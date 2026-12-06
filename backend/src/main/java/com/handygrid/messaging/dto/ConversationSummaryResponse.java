package com.handygrid.messaging.dto;

import com.handygrid.messaging.entity.Conversation;
import java.time.LocalDateTime;

/**
 * Compact view of a conversation for GET /api/conversations/me (chat list).
 * Contains the unread counter for the requesting user and the identity of the
 * other participant only: product rule is that parties see each other's names
 * in-platform, never phone numbers or emails.
 */
public class ConversationSummaryResponse {

    private Integer id;
    private Integer bookingId;
    private String conversationType;
    private LocalDateTime createdAt;
    private long unreadCount;
    private Integer otherParticipantId;
    private String otherParticipantName;

    public static ConversationSummaryResponse from(Conversation conversation,
                                                   long unreadCount,
                                                   Integer otherParticipantId,
                                                   String otherParticipantName) {
        ConversationSummaryResponse response = new ConversationSummaryResponse();
        response.setId(conversation.getId());
        response.setBookingId(conversation.getBookingId());
        response.setConversationType(conversation.getConversationType() != null
                ? conversation.getConversationType().name() : null);
        response.setCreatedAt(conversation.getCreatedAt());
        response.setUnreadCount(unreadCount);
        response.setOtherParticipantId(otherParticipantId);
        response.setOtherParticipantName(otherParticipantName);
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }

    public String getConversationType() { return conversationType; }
    public void setConversationType(String conversationType) { this.conversationType = conversationType; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public long getUnreadCount() { return unreadCount; }
    public void setUnreadCount(long unreadCount) { this.unreadCount = unreadCount; }

    public Integer getOtherParticipantId() { return otherParticipantId; }
    public void setOtherParticipantId(Integer otherParticipantId) { this.otherParticipantId = otherParticipantId; }

    public String getOtherParticipantName() { return otherParticipantName; }
    public void setOtherParticipantName(String otherParticipantName) { this.otherParticipantName = otherParticipantName; }
}