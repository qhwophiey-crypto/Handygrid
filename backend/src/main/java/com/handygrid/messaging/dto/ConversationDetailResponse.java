package com.handygrid.messaging.dto;

import com.handygrid.messaging.entity.Conversation;
import com.handygrid.messaging.entity.ConversationParticipant;
import com.handygrid.user.entity.User;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Full view of a conversation for GET /api/conversations/{id} and for the
 * get-or-create response. Participants expose user id, display name, joined_at
 * and last_read_at (the latter powers read receipts / "seen" indicators).
 * Per product rule: no phone numbers, no emails, no role codes.
 */
public class ConversationDetailResponse {

    private Integer id;
    private Integer bookingId;
    private String conversationType;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private List<ParticipantView> participants;

    public static ConversationDetailResponse from(Conversation conversation,
                                                  List<ParticipantView> participants) {
        ConversationDetailResponse response = new ConversationDetailResponse();
        response.setId(conversation.getId());
        response.setBookingId(conversation.getBookingId());
        response.setConversationType(conversation.getConversationType() != null
                ? conversation.getConversationType().name() : null);
        response.setCreatedBy(conversation.getCreatedBy());
        response.setCreatedAt(conversation.getCreatedAt());
        response.setParticipants(participants);
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }

    public String getConversationType() { return conversationType; }
    public void setConversationType(String conversationType) { this.conversationType = conversationType; }

    public Integer getCreatedBy() { return createdBy; }
    public void setCreatedBy(Integer createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public List<ParticipantView> getParticipants() { return participants; }
    public void setParticipants(List<ParticipantView> participants) { this.participants = participants; }

    /** One conversation participant as visible to the requesting user. */
    public static class ParticipantView {

        private Integer userId;
        private String fullName;
        private LocalDateTime joinedAt;
        private LocalDateTime lastReadAt;

        public static ParticipantView from(ConversationParticipant participant, User user) {
            ParticipantView view = new ParticipantView();
            view.setUserId(participant.getId() != null ? participant.getId().getUserId() : null);
            view.setFullName(user != null ? user.getFullName() : null);
            view.setJoinedAt(participant.getJoinedAt());
            view.setLastReadAt(participant.getLastReadAt());
            return view;
        }

        public Integer getUserId() { return userId; }
        public void setUserId(Integer userId) { this.userId = userId; }

        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }

        public LocalDateTime getJoinedAt() { return joinedAt; }
        public void setJoinedAt(LocalDateTime joinedAt) { this.joinedAt = joinedAt; }

        public LocalDateTime getLastReadAt() { return lastReadAt; }
        public void setLastReadAt(LocalDateTime lastReadAt) { this.lastReadAt = lastReadAt; }
    }
}