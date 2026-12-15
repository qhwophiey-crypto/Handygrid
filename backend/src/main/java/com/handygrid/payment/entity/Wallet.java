package com.handygrid.payment.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Owner: Member 8 & Member 10
 * Purpose: A provider's earnings wallet — three balances, one row per provider.
 *
 * <p>The three buckets mean specific things:
 *
 * <ul>
 *   <li><strong>pending</strong> — earned but still under a hold (not yet withdrawable);</li>
 *   <li><strong>available</strong> — released and withdrawable now;</li>
 *   <li><strong>withdrawn</strong> — paid out, kept so the total is auditable.</li>
 * </ul>
 *
 * <p>{@code version} is mapped so Hibernate performs an optimistic check, and the database also
 * has a CHECK constraint (V14) that refuses a negative balance outright. Both exist on purpose:
 * the version catches a lost update in the application, the constraint catches a bug that tries to
 * go negative.
 */
@Entity
@Table(name = "wallets")
public class Wallet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "provider_id", nullable = false, unique = true)
    private Integer providerId;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "GHS";

    @Column(name = "pending_balance", nullable = false, precision = 14, scale = 2)
    private BigDecimal pendingBalance = BigDecimal.ZERO;

    @Column(name = "available_balance", nullable = false, precision = 14, scale = 2)
    private BigDecimal availableBalance = BigDecimal.ZERO;

    @Column(name = "withdrawn_balance", nullable = false, precision = 14, scale = 2)
    private BigDecimal withdrawnBalance = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "wallet_status", nullable = false)
    private WalletStatus walletStatus = WalletStatus.ACTIVE;

    @Version
    @Column(name = "version", nullable = false)
    private Integer version;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    /** Whether a wallet can be used at all. */
    public enum WalletStatus {
        ACTIVE,
        FROZEN,
        CLOSED
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getProviderId() { return providerId; }
    public void setProviderId(Integer providerId) { this.providerId = providerId; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public BigDecimal getPendingBalance() { return pendingBalance; }
    public void setPendingBalance(BigDecimal pendingBalance) { this.pendingBalance = pendingBalance; }

    public BigDecimal getAvailableBalance() { return availableBalance; }
    public void setAvailableBalance(BigDecimal availableBalance) {
        this.availableBalance = availableBalance;
    }

    public BigDecimal getWithdrawnBalance() { return withdrawnBalance; }
    public void setWithdrawnBalance(BigDecimal withdrawnBalance) {
        this.withdrawnBalance = withdrawnBalance;
    }

    public WalletStatus getWalletStatus() { return walletStatus; }
    public void setWalletStatus(WalletStatus walletStatus) { this.walletStatus = walletStatus; }

    public Integer getVersion() { return version; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public boolean isUsable() {
        return walletStatus == WalletStatus.ACTIVE;
    }
}
