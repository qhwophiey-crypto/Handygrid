package com.handygrid.calling.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: JPA entity mapping the calls table in V10. The table has no updated_at column,
 * so like Booking this entity declares its audit fields inline and must not extend BaseEntity.
 * public_id is a UUID string (VARCHAR(36)) so call ids never leak into WebSocket topics.
 */
@Entity
@Table(
    name = "calls",
    indexes = {
        @Index(name = "idx_calls_conversation", columnList = "conversation_id, created_at")
    }
)
public class CallSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "public_id", nullable = false, unique = true, length = 36)
    private String publicId;

    @Column(name = "conversation_id", nullable = false)
    private Integer conversationId;

    @Column(name = "booking_id")
    private Integer bookingId;

    @Column(name = "initiated_by", nullable = false)
    private Integer initiatedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "call_type", nullable = false)
    private CallType callType = CallType.AUDIO;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private CallStatus status = CallStatus.RINGING;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    @Column(name = "end_reason", length = 40)
    private String endReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Integer getId() { return id; }
    public String getPublicId() { return publicId; }
    public void setPublicId(String publicId) { this.publicId = publicId; }
    public Integer getConversationId() { return conversationId; }
    public void setConversationId(Integer conversationId) { this.conversationId = conversationId; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public Integer getInitiatedBy() { return initiatedBy; }
    public void setInitiatedBy(Integer initiatedBy) { this.initiatedBy = initiatedBy; }
    public CallType getCallType() { return callType; }
    public void setCallType(CallType callType) { this.callType = callType; }
    public CallStatus getStatus() { return status; }
    public void setStatus(CallStatus status) { this.status = status; }
    public LocalDateTime getStartedAt() { return startedAt; }
    public void setStartedAt(LocalDateTime startedAt) { this.startedAt = startedAt; }
    public LocalDateTime getEndedAt() { return endedAt; }
    public void setEndedAt(LocalDateTime endedAt) { this.endedAt = endedAt; }
    public String getEndReason() { return endReason; }
    public void setEndReason(String endReason) { this.endReason = endReason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}