package com.handygrid.calling.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;

/**
 * Owner: Member 9
 * Purpose: Composite primary key (call_id, user_id) for call_participants in V10.
 */
@Embeddable
public class CallParticipantId implements Serializable {

    private static final long serialVersionUID = 1L;

    @Column(name = "call_id", nullable = false)
    private Integer callId;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    public CallParticipantId() {
    }

    public CallParticipantId(Integer callId, Integer userId) {
        this.callId = callId;
        this.userId = userId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        CallParticipantId that = (CallParticipantId) o;
        return Objects.equals(callId, that.callId) && Objects.equals(userId, that.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(callId, userId);
    }

    public Integer getCallId() { return callId; }
    public void setCallId(Integer callId) { this.callId = callId; }
    public Integer getUserId() { return userId; }
    public void setUserId(Integer userId) { this.userId = userId; }
}