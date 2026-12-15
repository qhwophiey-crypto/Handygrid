package com.handygrid.payment.entity;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The payment lifecycle states, mirroring the payments.status ENUM.
 *
 * <p>The ENUM in the database is the storage form; this type is the Java form. Ordering here
 * mirrors {@code V10__booking_foundation_reconciliation.sql}.
 */
public enum PaymentStatus {
    /** Created locally; the gateway has been asked to accept a charge. */
    INITIALIZED,
    /** The gateway reports the charge as ongoing or pending. */
    PENDING,
    /** Server-verified success (or a verified webhook). Never set from client input. */
    SUCCESS,
    /** Terminal: the gateway reported the charge failed. */
    FAILED,
    /** Terminal: the payment expired or was abandoned before money moved. */
    CANCELLED,
    /** Terminal for the amount: fully refunded. */
    REFUNDED,
    /** Some of the original amount has been refunded. */
    PARTIALLY_REFUNDED
}
