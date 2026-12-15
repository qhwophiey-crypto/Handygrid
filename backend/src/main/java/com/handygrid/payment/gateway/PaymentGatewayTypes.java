package com.handygrid.payment.gateway;

import com.handygrid.payment.money.Money;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The in- and out-bound shapes of the payment gateway port.
 *
 * <p>These are records rather than a grab-bag class so each command and result is immutable and
 * self-describing. None of them references a Paystack type.
 */
public final class PaymentGatewayTypes {

    private PaymentGatewayTypes() {
    }

    /**
     * A request to start a charge.
     *
     * @param reference the idempotency key; the gateway must not create two charges for one reference
     * @param amount    the amount to charge, already in the caller's currency
     * @param email     the customer's email, used by the gateway for receipts
     * @param bookingId carried into gateway metadata so a payment can be traced back
     * @param paymentId carried into gateway metadata
     * @param callbackUrl where the browser returns after payment, may be null
     */
    public record InitializeCommand(
            String reference,
            Money amount,
            String email,
            long bookingId,
            long paymentId,
            String callbackUrl) {
    }

    /** What the gateway returns when a charge is initialised. */
    public record InitializedPayment(
            String reference,
            String authorizationUrl,
            String accessCode) {
    }

    /**
     * The gateway's verified view of a charge.
     *
     * @param status      normalised to a small set; anything unknown becomes {@link VerifiedStatus#UNKNOWN}
     * @param reference   the reference the gateway actually settled
     * @param amount      the amount the gateway actually settled
     * @param paidAtEpochSeconds when the gateway recorded payment, or null
     */
    public record VerifiedPayment(
            String reference,
            VerifiedStatus status,
            Money amount,
            Long paidAtEpochSeconds,
            String gatewayResponse) {
    }

    /** The gateway statuses this module acts on, normalised from the provider's vocabulary. */
    public enum VerifiedStatus {
        /** The provider reports success; the caller must still compare amount and currency. */
        SUCCESS,
        /** The provider reports a definite failure. */
        FAILED,
        /** The customer abandoned the charge. */
        ABANDONED,
        /** Still in progress; the caller should keep the payment pending. */
        PENDING,
        /** A provider state this module does not model. Never treated as success. */
        UNKNOWN
    }

    /**
     * A refund request.
     *
     * @param gatewayReference the reference of the original charge
     * @param amount           null means "refund everything still refundable"
     * @param reason           a short merchant note, may be null
     * @param refundReference  this module's own reference for the refund, used for traceability
     */
    public record RefundCommand(
            String gatewayReference,
            Money amount,
            String reason,
            String refundReference) {
    }

    /** What the gateway returns when a refund is accepted. */
    public record RefundResult(
            String gatewayReference,
            RefundStatus status,
            Money amount) {
    }

    /** Normalised refund statuses. */
    public enum RefundStatus {
        PENDING,
        PROCESSING,
        COMPLETED,
        FAILED,
        UNKNOWN
    }
}
