package com.handygrid.calling.dto;

import com.handygrid.calling.entity.CallSession;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: REST view of a call session. Exposes no participant emails or phone numbers;
 * participants already know each other through the conversation.
 */
public class CallResponse {

    private Integer id;
    private String publicId;
    private Integer conversationId;
    private Integer bookingId;
    private Integer initiatedBy;
    private String callType;
    private String status;
    private LocalDateTime startedAt;
    private LocalDateTime endedAt;
    private String endReason;
    private LocalDateTime createdAt;

    public static CallResponse from(CallSession call) {
        CallResponse response = new CallResponse();
        response.setId(call.getId());
        response.setPublicId(call.getPublicId());
        response.setConversationId(call.getConversationId());
        response.setBookingId(call.getBookingId());
        response.setInitiatedBy(call.getInitiatedBy());
        response.setCallType(call.getCallType().name());
        response.setStatus(call.getStatus().name());
        response.setStartedAt(call.getStartedAt());
        response.setEndedAt(call.getEndedAt());
        response.setEndReason(call.getEndReason());
        response.setCreatedAt(call.getCreatedAt());
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getPublicId() { return publicId; }
    public void setPublicId(String publicId) { this.publicId = publicId; }
    public Integer getConversationId() { return conversationId; }
    public void setConversationId(Integer conversationId) { this.conversationId = conversationId; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public Integer getInitiatedBy() { return initiatedBy; }
    public void setInitiatedBy(Integer initiatedBy) { this.initiatedBy = initiatedBy; }
    public String getCallType() { return callType; }
    public void setCallType(String callType) { this.callType = callType; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getStartedAt() { return startedAt; }
    public void setStartedAt(LocalDateTime startedAt) { this.startedAt = startedAt; }
    public LocalDateTime getEndedAt() { return endedAt; }
    public void setEndedAt(LocalDateTime endedAt) { this.endedAt = endedAt; }
    public String getEndReason() { return endReason; }
    public void setEndReason(String endReason) { this.endReason = endReason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}