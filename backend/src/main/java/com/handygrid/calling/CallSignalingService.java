package com.handygrid.calling;

import com.handygrid.calling.dto.CallSignalMessage;
import com.handygrid.calling.dto.CallSignalRequest;
import com.handygrid.calling.entity.CallEvent;
import com.handygrid.calling.entity.CallEventType;
import com.handygrid.calling.entity.CallParticipant;
import com.handygrid.calling.entity.CallSession;
import com.handygrid.calling.entity.CallStatus;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: WebRTC signaling relay — validates that the publisher is a participant of a live
 * call, persists the signal in call_events (with its JSON payload), and forwards it untouched
 * to every other participant on /user/{email}/queue/calls. WebRTC media stays peer-to-peer;
 * the server never interprets offers, answers, or candidates.
 *
 * Errors are MessagingException (unchecked) so a rejected signal surfaces as a STOMP ERROR
 * frame to the offending client, matching the CONNECT interceptor's behavior from Task 4.
 */
@Service
public class CallSignalingService {

    private static final String CALL_QUEUE = "/queue/calls";

    private final CallSessionRepository callSessionRepository;
    private final CallParticipantRepository callParticipantRepository;
    private final CallEventRepository callEventRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public CallSignalingService(CallSessionRepository callSessionRepository,
                                CallParticipantRepository callParticipantRepository,
                                CallEventRepository callEventRepository,
                                UserRepository userRepository,
                                SimpMessagingTemplate messagingTemplate) {
        this.callSessionRepository = callSessionRepository;
        this.callParticipantRepository = callParticipantRepository;
        this.callEventRepository = callEventRepository;
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Relays one signaling message. Persistence and push happen inside the same transaction
     * (same documented trade-off as the chat push in Task 4); the sender is not echoed back —
     * their client already holds its own description.
     */
    @Transactional
    public void relaySignal(Principal principal, String publicId, CallSignalRequest request) {
        if (principal == null) {
            throw new MessagingException("Not authenticated");
        }
        User user = userRepository.findByEmailIgnoreCase(principal.getName())
                .orElseThrow(() -> new MessagingException("Account not found"));

        CallSession call = callSessionRepository.findByPublicId(publicId)
                .orElseThrow(() -> new MessagingException("Call not found: " + publicId));
        callParticipantRepository.findByIdCallIdAndIdUserId(call.getId(), user.getId())
                .orElseThrow(() -> new MessagingException("You are not a participant of this call"));
        if (call.getStatus() != CallStatus.RINGING && call.getStatus() != CallStatus.ACCEPTED) {
            throw new MessagingException("Call is not active");
        }

        CallEventType eventType = parseSignalingType(request.getType());
        if (request.getPayload() == null || request.getPayload().isNull()) {
            throw new MessagingException("payload is required for signaling events");
        }

        CallEvent event = new CallEvent();
        event.setCallId(call.getId());
        event.setActorId(user.getId());
        event.setEventType(eventType);
        event.setEventPayload(request.getPayload().toString());
        callEventRepository.save(event);

        CallSignalMessage message = CallSignalMessage.signal(call, eventType, user.getId(), request.getPayload());
        for (CallParticipant participant : callParticipantRepository.findByIdCallId(call.getId())) {
            if (participant.getId().getUserId().equals(user.getId())) {
                continue;
            }
            userRepository.findById(participant.getId().getUserId())
                    .ifPresent(other -> messagingTemplate.convertAndSendToUser(
                            other.getEmail(), CALL_QUEUE, message));
        }
    }

    private CallEventType parseSignalingType(String rawType) {
        if (rawType == null || rawType.isBlank()) {
            throw new MessagingException("type is required");
        }
        CallEventType type;
        try {
            type = CallEventType.valueOf(rawType.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new MessagingException("Unknown signal type: " + rawType);
        }
        if (type != CallEventType.OFFER_CREATED
                && type != CallEventType.ANSWER_CREATED
                && type != CallEventType.ICE_CANDIDATE) {
            throw new MessagingException(
                    "type must be OFFER_CREATED, ANSWER_CREATED, or ICE_CANDIDATE; call lifecycle uses the REST endpoints");
        }
        return type;
    }
}