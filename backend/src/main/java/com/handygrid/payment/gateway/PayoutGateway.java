package com.handygrid.payment.gateway;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The payout gateway port — recipients and transfers — kept separate from
 * {@link PaymentGateway} so a provider that supports charging but not payouts can implement only
 * the first.
 *
 * <p>Ghana transfers support mobile money (telco codes MTN, VOD, ATL) and GHIPSS bank accounts.
 * The caller supplies a provider code; the adapter never invents one.
 */
public interface PayoutGateway {

    /**
     * Registers a payout destination and returns a token.
     *
     * <p>Only the returned token is persisted; raw account credentials are never stored.
     */
    PayoutTypes.RecipientResult createRecipient(PayoutTypes.RecipientCommand command);

    /**
     * Creates a transfer.
     *
     * <p><strong>Not retried automatically.</strong> The reference must be stable per logical
     * transfer: reusing it on a manual retry is what stops a provider being paid twice.
     */
    PayoutTypes.TransferResult createTransfer(PayoutTypes.TransferCommand command);

    /** Asks the gateway whether a transfer succeeded, failed or was reversed. */
    TransferStatus verifyTransfer(String reference);

    String name();

    /** Normalised transfer states. */
    enum TransferStatus {
        PENDING,
        PROCESSING,
        SUCCESS,
        FAILED,
        REVERSED,
        NOT_FOUND,
        REQUIRES_OTP,
        UNKNOWN
    }
}
