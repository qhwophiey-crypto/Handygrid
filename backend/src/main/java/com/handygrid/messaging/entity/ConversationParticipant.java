package com.handygrid.messaging.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: Membership row in a conversation, mapping V10 conversation_participants.
 * last_read_at drives read receipts and unread counts; is_muted supports future
 * notification preferences. No created_at/updated_at columns in the table.
 */
@Entity
@Table(name = "conversation_participants")
public class ConversationParticipant {

    @EmbeddedId
    private ConversationParticipantId id;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private LocalDateTime joinedAt;

    @Column(name = "last_read_at")
    private LocalDateTime lastReadAt;

    @Column(name = "is_muted", nullable = false)
    private boolean isMuted = false;

    @PrePersist
    protected void onCreate() {
        if (joinedAt == null) {
            joinedAt = LocalDateTime.now();
        }
    }

    public ConversationParticipantId getId() { return id; }
    public void setId(ConversationParticipantId id) { this.id = id; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public LocalDateTime getLastReadAt() { return lastReadAt; }
    public void setLastReadAt(LocalDateTime lastReadAt) { this.lastReadAt = lastReadAt; }
    public boolean isMuted() { return isMuted; }
    public void setMuted(boolean isMuted) { this.isMuted = isMuted; }
}