package com.handygrid.payment.gateway;

import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializeCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializedPayment;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundResult;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedPayment;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The payment gateway port. Nothing in this package leaks a Paystack type into the
 * domain: the adapter converts to and from Paystack's shapes internally.
 */
public interface PaymentGateway {

    /**
     * Asks the gateway to accept a charge.
     *
     * <p>Idempotent from the caller's point of view: the supplied reference is the deduplication
     * key, so retrying with the same reference must not create a second charge.
     */
    InitializedPayment initialize(InitializeCommand command);

    /**
     * Fetches the gateway's own view of a charge. This is the server-side truth used before any
     * status change; the client is never consulted.
     */
    VerifiedPayment verify(String reference);

    /**
     * Requests a refund. When the command's {@code amount} is null the gateway refunds the full
     * remaining amount.
     *
     * <p><strong>Not retried automatically.</strong> A refund creates a real movement of money, so
     * the caller decides whether a failure is safe to repeat.
     */
    RefundResult refund(RefundCommand command);

    /** The provider's identifier in gateway-facing code and logs. */
    String name();
}
