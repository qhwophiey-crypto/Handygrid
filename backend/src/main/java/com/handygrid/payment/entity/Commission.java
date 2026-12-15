package com.handygrid.payment.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The commission charged on one successful payment.
 *
 * <p>The rate is <strong>copied onto the row</strong>. A later change to the platform rate must
 * never alter what a past payment was charged, so the settings table is read at calculation time
 * and the value is frozen here. `commissions` therefore remains a truthful historical record even
 * if every setting is later deactivated.
 */
@Entity
@Table(
        name = "commissions",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_commission_booking_payment",
                columnNames = {"booking_id", "payment_id"})
)
public class Commission {

    /** Lifecycle of a commission row. */
    public enum Status {
        /** Booked but not yet earned (the money is still held). */
        PENDING,
        /** The hold released; the provider may withdraw it. */
        EARNED,
        /** Refunded, in whole or in proportion. */
        REVERSED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "booking_id", nullable = false)
    private Integer bookingId;

    @Column(name = "payment_id", nullable = false)
    private Integer paymentId;

    @Column(name = "commission_setting_id")
    private Integer commissionSettingId;

    @Column(name = "gross_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal grossAmount;

    @Column(name = "percentage_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal percentageRate;

    @Column(name = "commission_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal commissionAmount;

    @Column(name = "provider_net_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal providerNetAmount;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "GHS";

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private Status status = Status.PENDING;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }

    public Integer getPaymentId() { return paymentId; }
    public void setPaymentId(Integer paymentId) { this.paymentId = paymentId; }

    public Integer getCommissionSettingId() { return commissionSettingId; }
    public void setCommissionSettingId(Integer commissionSettingId) {
        this.commissionSettingId = commissionSettingId;
    }

    public BigDecimal getGrossAmount() { return grossAmount; }
    public void setGrossAmount(BigDecimal grossAmount) { this.grossAmount = grossAmount; }

    public BigDecimal getPercentageRate() { return percentageRate; }
    public void setPercentageRate(BigDecimal percentageRate) { this.percentageRate = percentageRate; }

    public BigDecimal getCommissionAmount() { return commissionAmount; }
    public void setCommissionAmount(BigDecimal commissionAmount) {
        this.commissionAmount = commissionAmount;
    }

    public BigDecimal getProviderNetAmount() { return providerNetAmount; }
    public void setProviderNetAmount(BigDecimal providerNetAmount) {
        this.providerNetAmount = providerNetAmount;
    }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
