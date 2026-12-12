package com.handygrid.calling.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: JPA entity mapping call_events in V10 — the audit trail of call lifecycle and
 * WebRTC signaling events. event_payload is a MySQL JSON column; @JdbcTypeCode(SqlTypes.JSON)
 * is required so schema validation accepts it. Lifecycle events persist NULL payloads;
 * signaling events (next task) persist the raw relay payload.
 */
@Entity
@Table(
    name = "call_events",
    indexes = {
        @Index(name = "idx_call_events_call", columnList = "call_id, created_at")
    }
)
public class CallEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "call_id", nullable = false)
    private Integer callId;

    @Column(name = "actor_id", nullable = false)
    private Integer actorId;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false)
    private CallEventType eventType;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "event_payload")
    private String eventPayload;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Integer getId() { return id; }
    public Integer getCallId() { return callId; }
    public void setCallId(Integer callId) { this.callId = callId; }
    public Integer getActorId() { return actorId; }
    public void setActorId(Integer actorId) { this.actorId = actorId; }
    public CallEventType getEventType() { return eventType; }
    public void setEventType(CallEventType eventType) { this.eventType = eventType; }
    public String getEventPayload() { return eventPayload; }
    public void setEventPayload(String eventPayload) { this.eventPayload = eventPayload; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}