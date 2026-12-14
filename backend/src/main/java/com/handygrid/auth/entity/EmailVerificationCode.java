package com.handygrid.auth.entity;

import com.handygrid.common.BaseEntity;
import com.handygrid.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * Single-use, expiring 6-digit OTP delivered by email or SMS. Only the
 * SHA-256 hash of the code is stored. Purpose is EMAIL_VERIFICATION
 * (registration), EMAIL_CHANGE (confirming a new email) or PHONE_CHANGE
 * (confirming a new phone number); channel is EMAIL or SMS and target is the
 * destination address/number the code was sent to.
 */
@Entity
@Table(name = "email_verification_codes")
public class EmailVerificationCode extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "target", nullable = false, length = 190)
    private String target;

    @Column(name = "purpose", nullable = false, length = 30)
    private String purpose;

    @Column(name = "channel", nullable = false, length = 10)
    private String channel = "EMAIL";

    @Column(name = "code_hash", nullable = false, length = 255)
    private String codeHash;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "attempts", nullable = false)
    private int attempts = 0;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;

    public boolean isActive(LocalDateTime now) {
        return consumedAt == null && expiresAt != null && expiresAt.isAfter(now);
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getTarget() {
        return target;
    }

    public void setTarget(String target) {
        this.target = target;
    }

    public String getPurpose() {
        return purpose;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public String getChannel() {
        return channel;
    }

    public void setChannel(String channel) {
        this.channel = channel;
    }

    public String getCodeHash() {
        return codeHash;
    }

    public void setCodeHash(String codeHash) {
        this.codeHash = codeHash;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(LocalDateTime expiresAt) {
        this.expiresAt = expiresAt;
    }

    public int getAttempts() {
        return attempts;
    }

    public void setAttempts(int attempts) {
        this.attempts = attempts;
    }

    public LocalDateTime getConsumedAt() {
        return consumedAt;
    }

    public void setConsumedAt(LocalDateTime consumedAt) {
        this.consumedAt = consumedAt;
    }
}
