package com.handygrid.calling;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.calling.dto.CallSignalMessage;
import com.handygrid.calling.entity.CallEvent;
import com.handygrid.calling.entity.CallEventType;
import com.handygrid.calling.entity.CallParticipant;
import com.handygrid.calling.entity.CallParticipantId;
import com.handygrid.calling.entity.CallParticipantStatus;
import com.handygrid.calling.entity.CallSession;
import com.handygrid.calling.entity.CallStatus;
import com.handygrid.messaging.ConversationParticipantRepository;
import com.handygrid.messaging.ConversationRepository;
import com.handygrid.messaging.entity.Conversation;
import com.handygrid.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Owner: Member 9
 * Purpose: Audio call session lifecycle — initiate, accept, reject, end, and missed-call
 * expiry — with participant access control, call_events recording, and WebSocket lifecycle
 * notifications to the other participants.
 *
 * Status machine (calls.status in V10):
 *   RINGING  -> ACCEPTED (callee accepts) | REJECTED (callee declines)
 *             | MISSED    (still ringing after RINGING_TIMEOUT_SECONDS)
 *             | ENDED     (initiator cancels while ringing, end_reason CANCELLED)
 *   ACCEPTED -> ENDED    (a participant hangs up, end_reason HANGUP)
 *
 * MVP trade-offs (documented; revisit for multi-party or rejoin support):
 *  - Calls are 1:1 per conversation; at most one live RINGING/ACCEPTED call may exist.
 *  - Missed-call expiry is lazy: startCall and read paths sweep the conversation's stale
 *    RINGING rows instead of using a scheduler (no @Scheduled infra exists yet).
 *  - Transitions guard on the loaded status and save (last-writer-wins); the residual
 *    races (double-tap end) converge to the same final state, so no row locks are used.
 *  - Lifecycle pushes are sent inside the mutating transaction (same trade-off as the
 *    Task 4 chat push): simplest correct ordering, delivery is best-effort.
 */
@Service
public class CallService {

    /** A call still RINGING after this long is marked MISSED the next time it is touched. */
    private static final int RINGING_TIMEOUT_SECONDS = 60;

    private static final String END_REASON_CANCELLED = "CANCELLED";
    private static final String END_REASON_HANGUP = "HANGUP";
    private static final String END_REASON_REJECTED = "REJECTED";
    private static final String END_REASON_MISSED = "MISSED";

    /** User-destination queue for call events; resolves to /user/{email}/queue/calls. */
    private static final String CALL_QUEUE = "/queue/calls";

    private final CurrentUserResolver currentUserResolver;
    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository conversationParticipantRepository;
    private final CallSessionRepository callSessionRepository;
    private final CallParticipantRepository callParticipantRepository;
    private final CallEventRepository callEventRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public CallService(CurrentUserResolver currentUserResolver,
                       ConversationRepository conversationRepository,
                       ConversationParticipantRepository conversationParticipantRepository,
                       CallSessionRepository callSessionRepository,
                       CallParticipantRepository callParticipantRepository,
                       CallEventRepository callEventRepository,
                       UserRepository userRepository,
                       SimpMessagingTemplate messagingTemplate) {
        this.currentUserResolver = currentUserResolver;
        this.conversationRepository = conversationRepository;
        this.conversationParticipantRepository = conversationParticipantRepository;
        this.callSessionRepository = callSessionRepository;
        this.callParticipantRepository = callParticipantRepository;
        this.callEventRepository = callEventRepository;
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Starts a RINGING call in an existing conversation. Every conversation participant gets
     * a call_participants row marked RINGING (INVITED stays reserved for future async
     * delivery flows). Sweeps stale RINGING rows to MISSED first, then fails with 409 if a
     * live call still exists in the conversation.
     */
    @Transactional
    public CallSession startCall(Authentication authentication, Integer conversationId) {
        Integer userId = currentUserResolver.requireUserId(authentication);
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
        requireConversationParticipant(conversationId, userId);

        expireStaleRingingCall(conversationId);

        callSessionRepository
                .findFirstByConversationIdAndStatusInOrderByCreatedAtDescIdDesc(
                        conversationId, List.of(CallStatus.RINGING, CallStatus.ACCEPTED))
                .ifPresent(active -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "An active call already exists in this conversation");
                });

        CallSession draft = new CallSession();
        draft.setPublicId(UUID.randomUUID().toString());
        draft.setConversationId(conversationId);
        draft.setBookingId(conversation.getBookingId());
        draft.setInitiatedBy(userId);
        draft.setStatus(CallStatus.RINGING);
        final CallSession call = callSessionRepository.save(draft);

        List<CallParticipant> participants = conversationParticipantRepository
                .findByIdConversationId(conversationId).stream()
                .map(participant -> participantFor(call.getId(), participant.getId().getUserId()))
                .toList();
        callParticipantRepository.saveAll(participants);

        logEvent(call, userId, CallEventType.CALL_CREATED, null);
        notifyOtherParticipants(call, CallEventType.CALL_CREATED, userId);
        return call;
    }

    /**
     * Callee accepts: call RINGING -> ACCEPTED, the accepting participant -> JOINED, and
     * started_at is stamped on the first accept. The initiator cannot accept their own call.
     */
    @Transactional
    public CallSession acceptCall(Authentication authentication, String publicId) {
        Integer userId = currentUserResolver.requireUserId(authentication);
        CallSession call = requireCall(publicId);
        CallParticipant participant = requireCallParticipant(call.getId(), userId);

        if (call.getInitiatedBy().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The call initiator cannot accept their own call");
        }
        if (call.getStatus() != CallStatus.RINGING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Call is not ringing");
        }

        participant.setParticipantStatus(CallParticipantStatus.JOINED);
        participant.setJoinedAt(LocalDateTime.now());
        callParticipantRepository.save(participant);

        call.setStatus(CallStatus.ACCEPTED);
        if (call.getStartedAt() == null) {
            call.setStartedAt(LocalDateTime.now());
        }
        logEvent(call, userId, CallEventType.CALL_ACCEPTED, null);
        notifyOtherParticipants(call, CallEventType.CALL_ACCEPTED, userId);
        return callSessionRepository.save(call);
    }

    /** Callee declines while ringing: call RINGING -> REJECTED, participant -> DECLINED. */
    @Transactional
    public CallSession rejectCall(Authentication authentication, String publicId) {
        Integer userId = currentUserResolver.requireUserId(authentication);
        CallSession call = requireCall(publicId);
        CallParticipant participant = requireCallParticipant(call.getId(), userId);

        if (call.getInitiatedBy().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The call initiator cannot reject their own call; use endCall instead");
        }
        if (call.getStatus() != CallStatus.RINGING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Call is not ringing");
        }

        participant.setParticipantStatus(CallParticipantStatus.DECLINED);
        callParticipantRepository.save(participant);

        call.setStatus(CallStatus.REJECTED);
        call.setEndedAt(LocalDateTime.now());
        call.setEndReason(END_REASON_REJECTED);
        logEvent(call, userId, CallEventType.CALL_REJECTED, null);
        notifyOtherParticipants(call, CallEventType.CALL_REJECTED, userId);
        return callSessionRepository.save(call);
    }

    /**
     * Any participant ends a live call. While RINGING this is a cancel (end_reason
     * CANCELLED); while ACCEPTED the acting participant is marked LEFT and the reason
     * defaults to HANGUP. The optional reason is stored verbatim (max 40 chars).
     */
    @Transactional
    public CallSession endCall(Authentication authentication, String publicId, String reason) {
        Integer userId = currentUserResolver.requireUserId(authentication);
        CallSession call = requireCall(publicId);
        CallParticipant participant = requireCallParticipant(call.getId(), userId);

        if (call.getStatus() != CallStatus.RINGING && call.getStatus() != CallStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Call is not active");
        }

        boolean wasAccepted = call.getStatus() == CallStatus.ACCEPTED;
        if (wasAccepted) {
            participant.setParticipantStatus(CallParticipantStatus.LEFT);
            participant.setLeftAt(LocalDateTime.now());
            callParticipantRepository.save(participant);
        }

        call.setStatus(CallStatus.ENDED);
        call.setEndedAt(LocalDateTime.now());
        call.setEndReason(normalizeEndReason(reason, wasAccepted));
        logEvent(call, userId, CallEventType.CALL_ENDED, null);
        notifyOtherParticipants(call, CallEventType.CALL_ENDED, userId);
        return callSessionRepository.save(call);
    }

    /** Participant-or-admin read of a single call; sweeps a stale RINGING call to MISSED. */
    @Transactional
    public CallSession getCallForUser(Authentication authentication, String publicId) {
        CallSession call = requireCall(publicId);
        Integer userId = currentUserResolver.requireUserId(authentication);
        boolean admin = currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN");
        if (!admin) {
            requireCallParticipant(call.getId(), userId);
        }
        expireStaleRingingCall(call.getConversationId());
        return call;
    }

    /** Call history for a conversation, newest first — participants or admins only. */
    @Transactional
    public List<CallSession> getCallHistory(Authentication authentication, Integer conversationId) {
        Integer userId = currentUserResolver.requireUserId(authentication);
        conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
        boolean admin = currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN");
        if (!admin) {
            requireConversationParticipant(conversationId, userId);
        }
        expireStaleRingingCall(conversationId);
        return callSessionRepository.findByConversationIdOrderByCreatedAtDescIdDesc(conversationId);
    }

    private CallParticipant participantFor(Integer callId, Integer userId) {
        CallParticipant participant = new CallParticipant();
        participant.setId(new CallParticipantId(callId, userId));
        participant.setParticipantStatus(CallParticipantStatus.RINGING);
        return participant;
    }

    private void requireConversationParticipant(Integer conversationId, Integer userId) {
        if (conversationParticipantRepository
                .findByIdConversationIdAndIdUserId(conversationId, userId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You are not a participant of this conversation");
        }
    }

    private CallSession requireCall(String publicId) {
        return callSessionRepository.findByPublicId(publicId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Call not found"));
    }

    private CallParticipant requireCallParticipant(Integer callId, Integer userId) {
        return callParticipantRepository.findByIdCallIdAndIdUserId(callId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "You are not a participant of this call"));
    }

    /**
     * Lazy missed-call sweep: the newest RINGING call of the conversation older than
     * RINGING_TIMEOUT_SECONDS becomes MISSED (end_reason MISSED). Invoked on write and read
     * paths instead of a scheduler; the startCall conflict check runs after it, so a dead
     * ringing call never blocks the next one.
     */
    private void expireStaleRingingCall(Integer conversationId) {
        callSessionRepository
                .findFirstByConversationIdAndStatusOrderByCreatedAtDescIdDesc(
                        conversationId, CallStatus.RINGING)
                .filter(call -> Duration.between(call.getCreatedAt(), LocalDateTime.now())
                        .toSeconds() > RINGING_TIMEOUT_SECONDS)
                .ifPresent(call -> {
                    call.setStatus(CallStatus.MISSED);
                    call.setEndedAt(LocalDateTime.now());
                    call.setEndReason(END_REASON_MISSED);
                    callSessionRepository.save(call);
                    logEvent(call, call.getInitiatedBy(), CallEventType.CALL_ENDED, null);
                });
    }

    private String normalizeEndReason(String reason, boolean wasAccepted) {
        String defaultReason = wasAccepted ? END_REASON_HANGUP : END_REASON_CANCELLED;
        if (reason == null || reason.isBlank()) {
            return defaultReason;
        }
        String trimmed = reason.trim();
        if (trimmed.length() > 40) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "end_reason must be at most 40 characters");
        }
        return trimmed;
    }

    private void logEvent(CallSession call, Integer actorId, CallEventType eventType, String payload) {
        CallEvent event = new CallEvent();
        event.setCallId(call.getId());
        event.setActorId(actorId);
        event.setEventType(eventType);
        event.setEventPayload(payload);
        callEventRepository.save(event);
    }

    /**
     * Pushes a call lifecycle notification to every other participant on
     * /user/{email}/queue/calls, mirroring the chat push (Task 4) including its documented
     * trade-off: sent inside the mutating transaction, best-effort delivery.
     */
    private void notifyOtherParticipants(CallSession call, CallEventType eventType, Integer actorId) {
        CallSignalMessage message = CallSignalMessage.lifecycle(call, eventType, actorId);
        for (CallParticipant participant : callParticipantRepository.findByIdCallId(call.getId())) {
            if (participant.getId().getUserId().equals(actorId)) {
                continue;
            }
            userRepository.findById(participant.getId().getUserId())
                    .ifPresent(other -> messagingTemplate.convertAndSendToUser(
                            other.getEmail(), CALL_QUEUE, message));
        }
    }
}