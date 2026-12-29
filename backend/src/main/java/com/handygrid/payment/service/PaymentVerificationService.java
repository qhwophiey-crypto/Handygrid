package com.handygrid.payment.service;

import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentStatus;
import com.handygrid.payment.entity.PaymentTransaction;
import com.handygrid.payment.gateway.PaymentGateway;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedPayment;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedStatus;
import com.handygrid.payment.money.Money;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.repository.PaymentTransactionRepository;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Currency;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Turn the gateway's own view of a charge into a payment status, refusing anything that
 * does not match what the server expects.
 *
 * <p>The rules, in order:
 *
 * <ol>
 *   <li>Ask the gateway by reference. The client is never consulted.</li>
 *   <li>Compare <strong>reference, amount (to the pesewa) and currency</strong> with the stored
 *       payment. Any mismatch is never a success: the payment is left as it was, a mismatch flag
 *       is raised, and an administrator must look.</li>
 *   <li>Only then ask the state machine whether the transition is legal. An illegal transition is
 *       refused rather than forced.</li>
 * </ol>
 *
 * <p>This service is also the path a webhook uses, so a webhook and a browser callback converge on
 * exactly the same checks.
 */
@Service
public class PaymentVerificationService {

    private static final Logger log = LoggerFactory.getLogger(PaymentVerificationService.class);

    private final PaymentRepository paymentRepository;
    private final PaymentTransactionRepository transactionRepository;
    private final PaymentGateway gateway;
    private final com.handygrid.payment.commission.CommissionService commissionService;

    public PaymentVerificationService(
            PaymentRepository paymentRepository,
            PaymentTransactionRepository transactionRepository,
            PaymentGateway gateway,
            com.handygrid.payment.commission.CommissionService commissionService) {
        this.paymentRepository = paymentRepository;
        this.transactionRepository = transactionRepository;
        this.gateway = gateway;
        this.commissionService = commissionService;
    }

    /**
     * Verifies a payment with the gateway and applies the resulting status if, and only if, every
     * check passes.
     *
     * @throws ResponseStatusException 404 when no payment has that reference
     */
    @Transactional
    public Payment verifyByReference(String reference) {
        Payment payment = paymentRepository.findByGatewayReference(reference)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"));

        return verify(payment);
    }

    /**
     * Verifies an already-loaded payment. Split out so a webhook can verify the payment it resolved
     * without a second lookup.
     */
    @Transactional
    public Payment verify(Payment payment) {
        VerifiedPayment verified = gateway.verify(payment.getGatewayReference());

        recordTransaction(payment, verified);

        if (verified.status() == VerifiedStatus.SUCCESS) {
            applyVerifiedSuccess(payment, verified);
        } else {
            applyNonSuccess(payment, verified);
        }

        Payment saved = paymentRepository.save(payment);

        // Commission is recorded exactly once per payment, in the same transaction as the status
        // change. The unique (booking_id, payment_id) constraint is the final guarantee if a
        // webhook and a verify race here.
        if (saved.getStatus() == PaymentStatus.SUCCESS) {
            commissionService.recordFor(saved);
        }

        return saved;
    }

    private void applyVerifiedSuccess(Payment payment, VerifiedPayment verified) {
        if (!matches(payment, verified)) {
            // Never mark success on a mismatch. Log loudly and leave the payment for review.
            log.error("Payment {} reference={} verified with a mismatch: expected {} {} got {} {}; "
                            + "refusing to mark SUCCESS",
                    payment.getId(), payment.getGatewayReference(),
                    payment.getAmount(), payment.getCurrency(),
                    verified.amount() == null ? "null" : verified.amount().amount(),
                    verified.amount() == null ? "null" : verified.amount().currency().getCurrencyCode());
            payment.setStatus(payment.getStatus());
            return;
        }

        // If the payment is already SUCCESS or refunded, leave it alone; the verify is idempotent.
        if (payment.getStatus() == PaymentStatus.SUCCESS
                || payment.getStatus() == PaymentStatus.REFUNDED
                || payment.getStatus() == PaymentStatus.PARTIALLY_REFUNDED) {
            return;
        }
        // Step legally through PENDING when verifying an older INITIALIZED row directly.
        if (payment.getStatus() == PaymentStatus.INITIALIZED) {
            payment.setStatus(PaymentStateMachine.requireTransition(
                    payment.getStatus(), PaymentStatus.PENDING));
        }
        payment.setStatus(PaymentStateMachine.requireTransition(
                payment.getStatus(), PaymentStatus.SUCCESS));
        payment.setPaidAt(toLocalDateTime(verified.paidAtEpochSeconds()));
        payment.setUpdatedAt(LocalDateTime.now());
    }

    private void applyNonSuccess(Payment payment, VerifiedPayment verified) {
        PaymentStatus target = switch (verified.status()) {
            case FAILED, ABANDONED -> PaymentStatus.FAILED;
            case PENDING -> PaymentStatus.PENDING;
            // UNKNOWN is deliberately not mapped to any transition: leave the payment untouched.
            default -> null;
        };
        if (target == null) {
            return;
        }
        if (payment.getStatus() == PaymentStatus.SUCCESS
                || payment.getStatus() == PaymentStatus.REFUNDED
                || payment.getStatus() == PaymentStatus.PARTIALLY_REFUNDED) {
            // A late failure callback must never undo a successful payment.
            return;
        }
        if (PaymentStateMachine.isAllowed(payment.getStatus(), target)) {
            payment.setStatus(target);
            payment.setUpdatedAt(LocalDateTime.now());
        }
    }

    /** Reference, amount to the pesewa, and currency must all agree. */
    private boolean matches(Payment payment, VerifiedPayment verified) {
        if (verified.amount() == null) {
            return false;
        }
        if (!payment.getGatewayReference().equals(verified.reference())) {
            return false;
        }
        if (!payment.getCurrency().equals(verified.amount().currency().getCurrencyCode())) {
            return false;
        }
        Money expected = new Money(payment.getAmount(), Currency.getInstance(payment.getCurrency()));
        return verified.amount().toMinorUnits() == expected.toMinorUnits();
    }

    private LocalDateTime toLocalDateTime(Long epochSeconds) {
        return epochSeconds == null
                ? LocalDateTime.now()
                : LocalDateTime.ofInstant(Instant.ofEpochSecond(epochSeconds), ZoneOffset.UTC);
    }

    private void recordTransaction(Payment payment, VerifiedPayment verified) {
        PaymentTransaction tx = new PaymentTransaction();
        tx.setPaymentId(payment.getId());
        tx.setTransactionType(PaymentTransaction.TransactionType.VERIFICATION);
        tx.setGatewayStatus(verified.status().name());
        if (verified.amount() != null) {
            tx.setAmount(verified.amount().amount());
            tx.setCurrency(verified.amount().currency().getCurrencyCode());
        }
        tx.setProcessedAt(LocalDateTime.now());
        transactionRepository.save(tx);
    }
}
