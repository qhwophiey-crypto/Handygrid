package com.handygrid.calling.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: JPA entity mapping call_participants in V10 — one row per user on a call,
 * tracking each participant's individual ring/join/leave state via the composite key.
 */
@Entity
@Table(name = "call_participants")
public class CallParticipant {

    @EmbeddedId
    private CallParticipantId id;

    @Enumerated(EnumType.STRING)
    @Column(name = "participant_status", nullable = false)
    private CallParticipantStatus participantStatus = CallParticipantStatus.INVITED;

    @Column(name = "joined_at")
    private LocalDateTime joinedAt;

    @Column(name = "left_at")
    private LocalDateTime leftAt;

    public CallParticipantId getId() { return id; }
    public void setId(CallParticipantId id) { this.id = id; }
    public CallParticipantStatus getParticipantStatus() { return participantStatus; }
    public void setParticipantStatus(CallParticipantStatus participantStatus) { this.participantStatus = participantStatus; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public void setJoinedAt(LocalDateTime joinedAt) { this.joinedAt = joinedAt; }
    public LocalDateTime getLeftAt() { return leftAt; }
    public void setLeftAt(LocalDateTime leftAt) { this.leftAt = leftAt; }
}