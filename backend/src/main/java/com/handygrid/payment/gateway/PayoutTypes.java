package com.handygrid.payment.gateway;

import com.handygrid.payment.money.Money;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The in- and out-bound shapes of the payout gateway port.
 *
 * <p>Ghana payouts go to mobile money (telco codes MTN, VOD, ATL) or a GHIPSS bank account. The
 * provider code is supplied by the caller and validated against the gateway's own list; nothing
 * here guesses a code.
 */
public final class PayoutTypes {

    private PayoutTypes() {
    }

    /** Where a payout can be sent. */
    public enum RecipientType {
        MOBILE_MONEY,
        BANK_ACCOUNT
    }

    /**
     * A request to register a payout destination.
     *
     * @param type          mobile money or bank account
     * @param accountName   the name on the account
     * @param accountNumber a phone number for mobile money, an account number for a bank
     * @param providerCode  the telco code (MTN/VOD/ATL) or the GHIPSS bank code
     * @param displayLabel  a masked label for the UI, e.g. "MTN •••• 4987"; may be null
     */
    public record RecipientCommand(
            RecipientType type,
            String accountName,
            String accountNumber,
            String providerCode,
            String displayLabel) {
    }

    /**
     * The result of registering a recipient.
     *
     * @param token        the gateway's recipient code — the only credential this module stores
     * @param displayLabel a masked label safe to show in the UI
     */
    public record RecipientResult(String token, String displayLabel) {
    }

    /**
     * A request to send money.
     *
     * @param reference the stable, unique transfer reference; reused on a manual retry
     * @param recipientToken the recipient code returned by {@link #createRecipient}
     * @param amount    the amount to send
     * @param reason    a short description, may be null
     */
    public record TransferCommand(
            String reference,
            String recipientToken,
            Money amount,
            String reason) {
    }

    /** What the gateway returns when a transfer is created. */
    public record TransferResult(
            String reference,
            PayoutGateway.TransferStatus status,
            Money amount) {
    }
}
