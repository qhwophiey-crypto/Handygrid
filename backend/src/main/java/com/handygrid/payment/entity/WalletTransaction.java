package com.handygrid.payment.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Owner: Member 8 & Member 10
 * Purpose: One immutable entry in a provider's wallet ledger.
 *
 * <p><strong>Append-only.</strong> A balance never changes without a row here, and a row is never
 * updated or deleted, so the sum of a wallet's ledger always explains its balances. The unique
 * {@code transaction_reference} and {@code idempotency_key} make a retried operation a no-op
 * rather than a duplicate credit.
 */
@Entity
@Table(
        name = "wallet_transactions",
        indexes = @Index(name = "idx_wallet_transactions_wallet",
                columnList = "wallet_id, created_at")
)
public class WalletTransaction {

    /** Why money moved, mirroring the ENUM in V10. */
    public enum Type {
        BOOKING_EARNING,
        PENDING_RELEASE,
        WITHDRAWAL,
        WITHDRAWAL_REVERSAL,
        REFUND_DEBIT,
        ADJUSTMENT,
        COMMISSION_REVERSAL
    }

    /** Which of the wallet's three balances moved. */
    public enum Bucket {
        PENDING,
        AVAILABLE,
        WITHDRAWN
    }

    public enum Direction {
        CREDIT,
        DEBIT
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "wallet_id", nullable = false)
    private Integer walletId;

    @Column(name = "booking_id")
    private Integer bookingId;

    @Column(name = "payment_id")
    private Integer paymentId;

    @Column(name = "transaction_reference", nullable = false, unique = true, length = 50)
    private String transactionReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false)
    private Type transactionType;

    @Enumerated(EnumType.STRING)
    @Column(name = "balance_bucket", nullable = false)
    private Bucket balanceBucket;

    @Enumerated(EnumType.STRING)
    @Column(name = "direction", nullable = false)
    private Direction direction;

    @Column(name = "amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "GHS";

    @Column(name = "description", length = 255)
    private String description;

    @Column(name = "idempotency_key", length = 190, unique = true)
    private String idempotencyKey;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getWalletId() { return walletId; }
    public void setWalletId(Integer walletId) { this.walletId = walletId; }

    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }

    public Integer getPaymentId() { return paymentId; }
    public void setPaymentId(Integer paymentId) { this.paymentId = paymentId; }

    public String getTransactionReference() { return transactionReference; }
    public void setTransactionReference(String transactionReference) {
        this.transactionReference = transactionReference;
    }

    public Type getTransactionType() { return transactionType; }
    public void setTransactionType(Type transactionType) { this.transactionType = transactionType; }

    public Bucket getBalanceBucket() { return balanceBucket; }
    public void setBalanceBucket(Bucket balanceBucket) { this.balanceBucket = balanceBucket; }

    public Direction getDirection() { return direction; }
    public void setDirection(Direction direction) { this.direction = direction; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
