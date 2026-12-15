package com.handygrid.payment.commission;

import com.handygrid.payment.money.Money;
import java.math.BigDecimal;
import java.util.Objects;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Work out the platform commission and the provider's net for a gross amount.
 *
 * <p>Two rules make the arithmetic defensible:
 *
 * <ol>
 *   <li>The commission is rounded <strong>once</strong>, HALF_UP, at scale 2 (inside
 *       {@link Money#percentage(BigDecimal)}).</li>
 *   <li>The net is the gross <em>minus</em> the commission — never an independently rounded
 *       percentage of the gross. That guarantees {@code commission + net == gross} exactly, for
 *       every amount and rate, which is what stops a ledger from drifting by a pesewa per
 *       transaction.</li>
 * </ol>
 *
 * <p>The rate is supplied per call; the caller copies it onto the commission row so history never
 * changes when the platform rate later changes. Nothing here holds a rate.
 */
public final class CommissionCalculator {

    private CommissionCalculator() {
    }

    /**
     * The result of a commission calculation.
     *
     * @param gross      the amount the customer paid
     * @param rate       the percentage rate applied, copied for the record
     * @param commission the platform's share
     * @param net        the provider's share, always {@code gross - commission}
     */
    public record Calculation(Money gross, BigDecimal rate, Money commission, Money net) {

        public Calculation {
            Objects.requireNonNull(gross, "gross");
            Objects.requireNonNull(rate, "rate");
            Objects.requireNonNull(commission, "commission");
            Objects.requireNonNull(net, "net");
            if (!commission.plus(net).equals(gross)) {
                throw new IllegalStateException(
                        "commission (" + commission + ") plus net (" + net
                                + ") does not equal gross (" + gross + ")");
            }
        }
    }

    /**
     * Calculates commission for a gross amount at a percentage rate.
     *
     * @throws IllegalArgumentException if the rate is negative or greater than 100
     */
    public static Calculation calculate(Money gross, BigDecimal percentageRate) {
        Objects.requireNonNull(gross, "gross");
        Objects.requireNonNull(percentageRate, "percentageRate");
        if (percentageRate.signum() < 0) {
            throw new IllegalArgumentException("percentage rate cannot be negative");
        }
        if (percentageRate.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("percentage rate cannot exceed 100: " + percentageRate);
        }

        Money commission = gross.percentage(percentageRate);
        // Subtraction, not a second percentage. This is the invariant.
        Money net = gross.minus(commission);
        return new Calculation(gross, percentageRate, commission, net);
    }

    /**
     * The commission to reverse when a payment is refunded.
     *
     * <p>Proportional to the refunded share of the original amount, rounded the same way, so a
     * sequence of partial refunds never reclaims more commission than was charged.
     *
     * @param originalCommission the commission on the original payment
     * @param originalGross      the original gross amount
     * @param refundAmount       the amount being refunded now
     */
    public static Money reversalFor(Money originalCommission, Money originalGross, Money refundAmount) {
        Objects.requireNonNull(originalCommission, "originalCommission");
        Objects.requireNonNull(originalGross, "originalGross");
        Objects.requireNonNull(refundAmount, "refundAmount");

        if (refundAmount.isZero()) {
            return Money.zero(originalCommission.currency());
        }
        if (refundAmount.isGreaterThan(originalGross)) {
            throw new IllegalArgumentException("refund cannot exceed the original gross amount");
        }
        if (originalGross.isZero()) {
            // A zero-value payment cannot have commission to reverse.
            return Money.zero(originalCommission.currency());
        }

        // refunded / gross, as an exact ratio, applied to the commission and rounded once.
        BigDecimal ratio = refundAmount.amount()
                .divide(originalGross.amount(), 10, java.math.RoundingMode.HALF_UP);
        return originalCommission.multipliedBy(ratio);
    }
}
