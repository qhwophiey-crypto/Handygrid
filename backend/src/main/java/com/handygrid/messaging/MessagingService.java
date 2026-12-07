package com.handygrid.messaging;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.messaging.dto.MessageResponse;
import com.handygrid.messaging.entity.Conversation;
import com.handygrid.messaging.entity.ConversationParticipant;
import com.handygrid.messaging.entity.ConversationParticipantId;
import com.handygrid.messaging.entity.ConversationType;
import com.handygrid.messaging.entity.Message;
import com.handygrid.messaging.entity.MessageType;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Owner: Member 9
 * Purpose: In-platform messaging business logic, access checks, and read receipts.
 *
 * Design notes:
 * - One conversation per booking, guaranteed by taking a pessimistic lock on the
 *   booking row (BookingRepository.findByIdForUpdate) before the get-or-create
 *   check. Two participants creating the conversation concurrently are serialized
 *   by the row lock; the second one sees the first one's conversation.
 * - Entities do NOT extend BaseEntity: the V10 messaging tables have no updated_at.
 * - Phone-number screening rejects messages that look like phone numbers, keeping
 *   communication inside the platform for the initial release.
 * - Every saved message is pushed over WebSocket to each participant's
 *   /user/{email}/queue/messages (convertAndSendToUser targets the email principal
 *   name set by StompJwtChannelInterceptor). Clients not connected simply miss the
 *   push and pick the message up on their next history fetch.
 */
@Service
public class MessagingService {

    /** Maximum characters allowed in one message (V10 messages.message_text is TEXT). */
    private static final int MAX_MESSAGE_LENGTH = 5000;
    /** Minimum digit count for a separator-containing digit cluster to count as a phone number. */
    private static final int MIN_PHONE_DIGITS = 7;

    /** Per-user queue where new messages are pushed (under the /user prefix). */
    private static final String MESSAGE_QUEUE = "/queue/messages";

    /**
     * Matches digit clusters that may contain phone-style separators
     * (spaces, dots, dashes, parentheses, leading +). The match is only treated
     * as a phone number if it contains {@link #MIN_PHONE_DIGITS} or more digits.
     * Known trade-off: full ISO dates like 2024-01-15 also match; acceptable for
     * an initial release because the error message explains the rule to the user.
     */
    private static final Pattern PHONE_LIKE_CLUSTER =
            Pattern.compile("\\+?\\d[\\d\\s().\\-]{5,}\\d");

    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository conversationParticipantRepository;
    private final MessageRepository messageRepository;
    private final BookingRepository bookingRepository;
    private final ProviderRepository providerRepository;
    private final UserRepository userRepository;
    private final CurrentUserResolver currentUserResolver;
    private final SimpMessagingTemplate messagingTemplate;

    public MessagingService(ConversationRepository conversationRepository,
                            ConversationParticipantRepository conversationParticipantRepository,
                            MessageRepository messageRepository,
                            BookingRepository bookingRepository,
                            ProviderRepository providerRepository,
                            UserRepository userRepository,
                            CurrentUserResolver currentUserResolver,
                            SimpMessagingTemplate messagingTemplate) {
        this.conversationRepository = conversationRepository;
        this.conversationParticipantRepository = conversationParticipantRepository;
        this.messageRepository = messageRepository;
        this.bookingRepository = bookingRepository;
        this.providerRepository = providerRepository;
        this.userRepository = userRepository;
        this.currentUserResolver = currentUserResolver;
        this.messagingTemplate = messagingTemplate;
    }

    // -------------------------------------------------------------------------
    // Conversation lifecycle
    // -------------------------------------------------------------------------

    /**
     * Returns the conversation attached to a booking, creating it (with both
     * participants) on first access. Only the booking's customer or provider may
     * open the conversation.
     */
    @Transactional
    public Conversation getOrCreateConversationForBooking(Authentication authentication, Integer bookingId) {
        User user = currentUserResolver.requireUser(authentication);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));

        if (!isBookingParticipant(booking, user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this booking");
        }

        // Serialize concurrent get-or-create attempts on the same booking.
        bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));

        return conversationRepository.findByBookingId(bookingId)
                .orElseGet(() -> createBookingConversation(booking, user.getId()));
    }

    private Conversation createBookingConversation(Booking booking, Integer createdBy) {
        Conversation conversation = new Conversation();
        conversation.setBookingId(booking.getId());
        conversation.setConversationType(ConversationType.BOOKING);
        conversation.setCreatedBy(createdBy);
        Conversation saved = conversationRepository.save(conversation);

        addParticipant(saved.getId(), booking.getCustomerId());
        // bookings.provider_id references provider_profiles.id, but conversation
        // participants are keyed by user id, so resolve the provider's user id.
        Integer providerUserId = booking.getProviderId() == null ? null
                : providerRepository.findById(booking.getProviderId())
                        .map(ProviderProfile::getUserId)
                        .orElse(null);
        addParticipant(saved.getId(), providerUserId);
        return saved;
    }

    private void addParticipant(Integer conversationId, Integer userId) {
        if (userId == null) {
            return; // e.g. booking not yet accepted: no provider to add
        }
        ConversationParticipant participant = new ConversationParticipant();
        participant.setId(new ConversationParticipantId(conversationId, userId));
        conversationParticipantRepository.save(participant);
    }

    // -------------------------------------------------------------------------
    // Messages
    // -------------------------------------------------------------------------

    /** Sends a TEXT message in a conversation. Participant-only; screens phone numbers. */
    @Transactional
    public Message sendMessage(Authentication authentication, Integer conversationId, String text) {
        User user = currentUserResolver.requireUser(authentication);
        requireConversation(conversationId);
        requireConversationParticipant(conversationId, user.getId());

        String body = text == null ? "" : text.trim();
        if (body.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty");
        }
        if (body.length() > MAX_MESSAGE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Message cannot exceed " + MAX_MESSAGE_LENGTH + " characters");
        }
        if (containsPhoneNumber(body)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Messages cannot contain phone numbers. Please keep communication within the platform");
        }

        Message message = new Message();
        message.setConversationId(conversationId);
        message.setSenderId(user.getId());
        message.setMessageType(MessageType.TEXT);
        message.setMessageText(body);
        Message saved = messageRepository.save(message);

        // Sending does not implicitly mark the sender's inbox read: unread counts
        // only change through the explicit mark-read endpoint.
        notifyConversationParticipants(saved);
        return saved;
    }

    /** Paged message history, oldest first. Participants and admins may read. */
    @Transactional(readOnly = true)
    public Page<Message> getMessages(Authentication authentication, Integer conversationId, int page, int size) {
        User user = currentUserResolver.requireUser(authentication);
        requireConversation(conversationId);
        if (!isConversationParticipant(conversationId, user.getId())
                && !currentUserResolver.hasRole(authentication, "ADMIN", "SUPER_ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this conversation");
        }
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        return messageRepository.findByConversationIdAndDeletedAtIsNullOrderBySentAtAscIdAsc(
                conversationId, PageRequest.of(safePage, safeSize));
    }

    /** Marks the caller's participation row as read up to now. Participant-only. */
    @Transactional
    public void markConversationRead(Authentication authentication, Integer conversationId) {
        User user = currentUserResolver.requireUser(authentication);
        requireConversation(conversationId);
        ConversationParticipant participant = conversationParticipantRepository
                .findByIdConversationIdAndIdUserId(conversationId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "You do not have access to this conversation"));
        participant.setLastReadAt(LocalDateTime.now());
        conversationParticipantRepository.save(participant);
    }

    /**
     * Unread incoming-message count for the caller in a conversation: messages
     * sent by others after the caller's last_read_at. Never read before counts
     * every incoming message.
     */
    @Transactional(readOnly = true)
    public long countUnreadMessages(Authentication authentication, Integer conversationId) {
        User user = currentUserResolver.requireUser(authentication);
        requireConversation(conversationId);
        requireConversationParticipant(conversationId, user.getId());

        ConversationParticipant participant = conversationParticipantRepository
                .findByIdConversationIdAndIdUserId(conversationId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "You do not have access to this conversation"));

        if (participant.getLastReadAt() == null) {
            return messageRepository.countByConversationIdAndSenderIdNotAndDeletedAtIsNull(
                    conversationId, user.getId());
        }
        return messageRepository.countByConversationIdAndSentAtAfterAndSenderIdNotAndDeletedAtIsNull(
                conversationId, participant.getLastReadAt(), user.getId());
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private Conversation requireConversation(Integer conversationId) {
        return conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
    }

    private void requireConversationParticipant(Integer conversationId, Integer userId) {
        if (!isConversationParticipant(conversationId, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this conversation");
        }
    }

    private boolean isConversationParticipant(Integer conversationId, Integer userId) {
        return conversationParticipantRepository
                .findByIdConversationIdAndIdUserId(conversationId, userId)
                .isPresent();
    }

    /** Customer or assigned provider of the booking. */
    private boolean isBookingParticipant(Booking booking, Integer userId) {
        if (booking.getCustomerId() != null && booking.getCustomerId().equals(userId)) {
            return true;
        }
        if (booking.getProviderId() == null) {
            return false;
        }
        return providerRepository.findByUserId(userId)
                .map(provider -> provider.getId().equals(booking.getProviderId()))
                .orElse(false);
    }

    /**
     * Pushes the saved message to every participant's /user/{email}/queue/messages,
     * sender included (multi-device sync). The push happens inside the sending
     * transaction; a client that fetches history immediately after receiving the
     * push may briefly miss the newest row if the commit has not landed yet —
     * acceptable for the initial release.
     */
    private void notifyConversationParticipants(Message savedMessage) {
        MessageResponse payload = MessageResponse.from(savedMessage);
        List<ConversationParticipant> participants =
                conversationParticipantRepository.findByIdConversationId(savedMessage.getConversationId());
        for (ConversationParticipant participant : participants) {
            userRepository.findById(participant.getId().getUserId())
                    .ifPresent(user -> messagingTemplate.convertAndSendToUser(
                            user.getEmail(), MESSAGE_QUEUE, payload));
        }
    }

    private boolean containsPhoneNumber(String text) {
        Matcher matcher = PHONE_LIKE_CLUSTER.matcher(text);
        while (matcher.find()) {
            String digits = matcher.group().replaceAll("\\D", "");
            if (digits.length() >= MIN_PHONE_DIGITS) {
                return true;
            }
        }
        return false;
    }
}