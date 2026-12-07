package com.handygrid.messaging;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.messaging.dto.ConversationDetailResponse;
import com.handygrid.messaging.dto.ConversationDetailResponse.ParticipantView;
import com.handygrid.messaging.dto.ConversationSummaryResponse;
import com.handygrid.messaging.entity.Conversation;
import com.handygrid.messaging.entity.ConversationParticipant;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Owner: Member 9
 * Purpose: Read-side conversation queries (chat list and conversation detail with
 * participants). Kept separate from MessagingService so the write-side service
 * (send / read receipts / get-or-create) stays focused; both enforce the same
 * participant-or-admin access rule.
 *
 * Note: the list endpoint resolves per-conversation unread counts and participant
 * names with one query each. A user has few conversations, so the N+1 pattern is
 * acceptable for the initial release; revisit with a projection query if chat
 * lists grow.
 */
@Service
public class ConversationQueryService {

    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository conversationParticipantRepository;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final CurrentUserResolver currentUserResolver;

    public ConversationQueryService(ConversationRepository conversationRepository,
                                    ConversationParticipantRepository conversationParticipantRepository,
                                    MessageRepository messageRepository,
                                    UserRepository userRepository,
                                    CurrentUserResolver currentUserResolver) {
        this.conversationRepository = conversationRepository;
        this.conversationParticipantRepository = conversationParticipantRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.currentUserResolver = currentUserResolver;
    }

    // -------------------------------------------------------------------------
    // Queries
    // -------------------------------------------------------------------------

    /** Chat list: every conversation the caller participates in, newest first. */
    @Transactional(readOnly = true)
    public List<ConversationSummaryResponse> listConversationsForUser(Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        List<Conversation> conversations = conversationRepository.findAllForUser(user.getId());

        return conversations.stream()
                .map(conversation -> toSummary(conversation, user.getId()))
                .toList();
    }

    /** Conversation detail incl. participants. Participants and admins may read. */
    @Transactional(readOnly = true)
    public ConversationDetailResponse getConversationDetail(Authentication authentication, Integer conversationId) {
        User user = currentUserResolver.requireUser(authentication);
        Conversation conversation = requireVisibleConversation(conversationId, user.getId(), authentication);

        List<ConversationParticipant> participants =
                conversationParticipantRepository.findByIdConversationId(conversationId);
        Map<Integer, User> usersById = findUsers(participants);

        List<ParticipantView> views = participants.stream()
                .map(participant -> ParticipantView.from(participant,
                        usersById.get(participant.getId().getUserId())))
                .toList();
        return ConversationDetailResponse.from(conversation, views);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private ConversationSummaryResponse toSummary(Conversation conversation, Integer userId) {
        List<ConversationParticipant> participants =
                conversationParticipantRepository.findByIdConversationId(conversation.getId());

        ConversationParticipant ownRow = participants.stream()
                .filter(participant -> participant.getId().getUserId().equals(userId))
                .findFirst()
                .orElse(null);

        ConversationParticipant other = participants.stream()
                .filter(participant -> !participant.getId().getUserId().equals(userId))
                .findFirst()
                .orElse(null);

        Integer otherId = other != null ? other.getId().getUserId() : null;
        String otherName = other != null
                ? userRepository.findById(otherId).map(User::getFullName).orElse(null)
                : null;
        long unread = countUnread(conversation.getId(), ownRow, userId);

        return ConversationSummaryResponse.from(conversation, unread, otherId, otherName);
    }

    private long countUnread(Integer conversationId, ConversationParticipant ownRow, Integer userId) {
        if (ownRow == null || ownRow.getLastReadAt() == null) {
            return messageRepository.countByConversationIdAndSenderIdNotAndDeletedAtIsNull(
                    conversationId, userId);
        }
        return messageRepository.countByConversationIdAndSentAtAfterAndSenderIdNotAndDeletedAtIsNull(
                conversationId, ownRow.getLastReadAt(), userId);
    }

    private Conversation requireVisibleConversation(Integer conversationId, Integer userId,
                                                    Authentication authentication) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
        boolean participant = conversationParticipantRepository
                .findByIdConversationIdAndIdUserId(conversationId, userId)
                .isPresent();
        if (!participant && !currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this conversation");
        }
        return conversation;
    }

    private Map<Integer, User> findUsers(List<ConversationParticipant> participants) {
        List<Integer> userIds = participants.stream()
                .map(participant -> participant.getId().getUserId())
                .toList();
        Map<Integer, User> usersById = new HashMap<>();
        userRepository.findAllById(userIds).forEach(user -> usersById.put(user.getId(), user));
        return usersById;
    }
}