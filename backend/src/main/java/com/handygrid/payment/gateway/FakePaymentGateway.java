package com.handygrid.payment.gateway;

import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializeCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializedPayment;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundResult;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundStatus;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedPayment;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedStatus;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Owner: Member 8 & Member 10
 * Purpose: An in-memory gateway for tests and local development. Never used in production.
 *
 * <p>It behaves like a well-behaved provider should: {@link #initialize} is idempotent per
 * reference, and {@link #verify} only reports what has been recorded. Tests drive outcomes by
 * calling {@link #markSuccess}, {@link #markFailed} and {@link #markPending} rather than by
 * stubbing HTTP.
 *
 * <p>Activated by the {@code fake-gateway} profile so it cannot be picked up accidentally in a
 * deployment that forgot to configure Paystack.
 */
@Component
@Profile({"test", "local", "fake-gateway"})
public class FakePaymentGateway implements PaymentGateway {

    private record Charge(InitializeCommand command, VerifiedStatus status, long paidAtEpochSeconds) {
    }

    private final Map<String, Charge> charges = new ConcurrentHashMap<>();

    @Override
    public InitializedPayment initialize(InitializeCommand command) {
        charges.putIfAbsent(command.reference(),
                new Charge(command, VerifiedStatus.PENDING, 0L));
        return new InitializedPayment(
                command.reference(),
                "https://fake-gateway.local/checkout/" + command.reference(),
                "access-" + command.reference());
    }

    @Override
    public VerifiedPayment verify(String reference) {
        Charge charge = charges.get(reference);
        if (charge == null) {
            return new VerifiedPayment(reference, VerifiedStatus.UNKNOWN, null, null, "no such charge");
        }
        return new VerifiedPayment(
                reference,
                charge.status(),
                charge.command().amount(),
                charge.paidAtEpochSeconds() == 0L ? null : charge.paidAtEpochSeconds(),
                charge.status().name());
    }

    @Override
    public RefundResult refund(RefundCommand command) {
        Charge charge = charges.get(command.gatewayReference());
        if (charge == null) {
            return new RefundResult(command.refundReference(), RefundStatus.FAILED, null);
        }
        return new RefundResult(
                command.refundReference(),
                RefundStatus.COMPLETED,
                command.amount() == null ? charge.command().amount() : command.amount());
    }

    @Override
    public String name() {
        return "FAKE";
    }

    // ---- test controls ----

    /** Marks a charge as successfully paid by the customer. */
    public void markSuccess(String reference) {
        update(reference, VerifiedStatus.SUCCESS, System.currentTimeMillis() / 1000);
    }

    /** Marks a charge as definitely failed. */
    public void markFailed(String reference) {
        update(reference, VerifiedStatus.FAILED, 0L);
    }

    /** Marks a charge as still in progress. */
    public void markPending(String reference) {
        update(reference, VerifiedStatus.PENDING, 0L);
    }

    /** Marks a charge as abandoned by the customer. */
    public void markAbandoned(String reference) {
        update(reference, VerifiedStatus.ABANDONED, 0L);
    }

    public boolean hasCharge(String reference) {
        return charges.containsKey(reference);
    }

    public int chargeCount() {
        return charges.size();
    }

    public void reset() {
        charges.clear();
    }

    private void update(String reference, VerifiedStatus status, long paidAt) {
        Charge existing = charges.get(reference);
        if (existing == null) {
            throw new IllegalArgumentException("no charge for reference " + reference);
        }
        charges.put(reference, new Charge(existing.command(), status, paidAt));
    }
}
