package com.handygrid.payment.refund;

import com.handygrid.payment.commission.CommissionCalculator;
import com.handygrid.payment.entity.Commission;
import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentStatus;
import com.handygrid.payment.entity.Refund;
import com.handygrid.payment.gateway.PaymentGateway;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundResult;
import com.handygrid.payment.money.Money;
import com.handygrid.payment.repository.CommissionRepository;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.repository.RefundRepository;
import com.handygrid.payment.service.PaymentStateMachine;
import java.math.BigDecimal;
import java.util.Currency;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Issue a refund against a successful payment, never exceeding what remains refundable.
 *
 * <p>The rules:
 *
 * <ol>
 *   <li>Only a payment in {@code SUCCESS} or {@code PARTIALLY_REFUNDED} can be refunded.</li>
 *   <li>The amount defaults to "everything left". A caller-supplied amount above the remaining
 *       refundable total is refused, never silently reduced: silently refunding less than asked
 *       would surprise an administrator.</li>
 *   <li>Commission is reversed proportionally to the refunded share, using the same documented
 *       rounding the charge used.</li>
 *   <li>The gateway call is <strong>not</strong> retried. A refund moves money; a failure is
 *       surfaced so a human decides.</li>
 * </ol>
 */
@Service
public class RefundService {

    private static final Logger log = LoggerFactory.getLogger(RefundService.class);

    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;
    private final CommissionRepository commissionRepository;
    private final PaymentGateway gateway;

    public RefundService(
            PaymentRepository paymentRepository,
            RefundRepository refundRepository,
            CommissionRepository commissionRepository,
            PaymentGateway gateway) {
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
        this.commissionRepository = commissionRepository;
        this.gateway = gateway;
    }

    /**
     * Requests a refund.
     *
     * @param paymentId   the payment to refund
     * @param requested   the amount, or null to refund everything remaining
     * @param reason      a short reason for the record
     * @param requestedBy the admin's user id
     */
    @Transactional
    public Refund request(Integer paymentId, BigDecimal requested, String reason, Integer requestedBy) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payment not found"));

        if (payment.getStatus() != PaymentStatus.SUCCESS
                && payment.getStatus() != PaymentStatus.PARTIALLY_REFUNDED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only a successful payment can be refunded");
        }

        Currency currency = Currency.getInstance(payment.getCurrency());
        Money paid = new Money(payment.getAmount(), currency);
        Money alreadyRefunded = new Money(
                refundRepository.sumCompletedForPayment(paymentId), currency);
        Money remaining = paid.minus(alreadyRefunded);

        if (!remaining.isPositive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This payment has already been fully refunded");
        }

        Money refundAmount = requested == null ? remaining : new Money(requested, currency);
        if (refundAmount.isGreaterThan(remaining)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Refund exceeds the remaining refundable amount of " + remaining);
        }
        if (!refundAmount.isPositive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Refund amount must be greater than zero");
        }

        Refund refund = new Refund();
        refund.setPaymentId(paymentId);
        refund.setBookingId(payment.getBookingId());
        refund.setAmount(refundAmount.amount());
        refund.setCurrency(currency.getCurrencyCode());
        refund.setReason(reason);
        refund.setRequestedBy(requestedBy);
        refund.setStatus(Refund.Status.REQUESTED);
        Refund saved = refundRepository.save(refund);

        // Ask the gateway. No automatic retry: a second refund would be a second movement of money.
        try {
            RefundResult result = gateway.refund(new RefundCommand(
                    payment.getGatewayReference(),
                    refundAmount,
                    reason,
                    "rf_" + UUID.randomUUID().toString().replace("-", "")));

            saved.setGatewayReference(result.gatewayReference());
            saved.setStatus(map(result.status()));
            if (result.status() == com.handygrid.payment.gateway.PaymentGatewayTypes.RefundStatus.COMPLETED) {
                applyCompletedEffects(payment, refundAmount, alreadyRefunded, paid);
            }
            return refundRepository.save(saved);
        } catch (RuntimeException e) {
            // The refund row survives as REQUESTED/FAILED evidence; no partial effect on money.
            log.error("Refund request for payment {} failed at the gateway", paymentId, e);
            saved.setStatus(Refund.Status.FAILED);
            return refundRepository.save(saved);
        }
    }

    private void applyCompletedEffects(
            Payment payment, Money refundAmount, Money alreadyRefunded, Money paid) {

        Money totalRefunded = alreadyRefunded.plus(refundAmount);
        boolean fullyRefunded = totalRefunded.isGreaterThan(paid) || totalRefunded.equals(paid);

        PaymentStatus target = fullyRefunded
                ? PaymentStatus.REFUNDED
                : PaymentStatus.PARTIALLY_REFUNDED;
        payment.setStatus(PaymentStateMachine.requireTransition(payment.getStatus(), target));
        paymentRepository.save(payment);

        // Reverse the commission proportionally. The original row keeps its amounts; the status
        // records that it is no longer wholly earned.
        Optional<Commission> existing = commissionRepository.findByPaymentId(payment.getId());
        existing.ifPresent(commission -> {
            Money originalCommission = new Money(commission.getCommissionAmount(),
                    Currency.getInstance(commission.getCurrency()));
            Money originalGross = new Money(commission.getGrossAmount(),
                    Currency.getInstance(commission.getCurrency()));
            Money reversal = CommissionCalculator.reversalFor(
                    originalCommission, originalGross, refundAmount);
            log.info("Reversing {} of commission on payment {} for a {} refund",
                    reversal, payment.getId(), refundAmount);
            commission.setStatus(Commission.Status.REVERSED);
            commissionRepository.save(commission);
        });
    }

    private Refund.Status map(
            com.handygrid.payment.gateway.PaymentGatewayTypes.RefundStatus status) {
        return switch (status) {
            case COMPLETED -> Refund.Status.COMPLETED;
            case PROCESSING -> Refund.Status.PROCESSING;
            case PENDING -> Refund.Status.REQUESTED;
            case FAILED -> Refund.Status.FAILED;
            case UNKNOWN -> Refund.Status.PROCESSING;
        };
    }
}
