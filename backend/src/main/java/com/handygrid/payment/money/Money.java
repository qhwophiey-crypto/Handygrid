package com.handygrid.payment.money;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.Objects;

/**
 * Owner: Member 8 & Member 10
 * Purpose: An exact monetary amount — a BigDecimal at scale 2 plus an ISO-4217 currency.
 *
 * <p>Money is the only way amounts travel through the payment module. There is no {@code double}
 * or {@code float} anywhere in the payment code, and none is accepted here.
 *
 * <p>Arithmetic between different currencies throws {@link CurrencyMismatchException} rather than
 * silently returning a wrong value.
 *
 * <p>{@link #toMinorUnits()} is the single place a gateway-facing integer is produced (pesewas for
 * GHS), so that conversion rule is not duplicated in the Paystack adapter.
 */
public record Money(BigDecimal amount, Currency currency) implements Comparable<Money> {

    public static final int SCALE = 2;

    public Money {
        Objects.requireNonNull(amount, "amount");
        Objects.requireNonNull(currency, "currency");
        if (amount.scale() > SCALE && amount.stripTrailingZeros().scale() > SCALE) {
            throw new IllegalArgumentException(
                    "amount has more than " + SCALE + " decimal places: " + amount.toPlainString());
        }
        // Normalise to exactly scale 2 so equality and hashing are predictable.
        amount = amount.setScale(SCALE, RoundingMode.UNNECESSARY);
    }

    public static Money of(String amount, String currencyCode) {
        return new Money(new BigDecimal(amount), Currency.getInstance(currencyCode));
    }

    public static Money of(BigDecimal amount, String currencyCode) {
        return new Money(amount, Currency.getInstance(currencyCode));
    }

    public static Money ghs(String amount) {
        return of(amount, "GHS");
    }

    public static Money zero(Currency currency) {
        return new Money(BigDecimal.ZERO, currency);
    }

    /** The number of decimal places in the gateway's minor unit (2 for GHS). */
    public int minorUnitDigits() {
        return currency.getDefaultFractionDigits();
    }

    /**
     * Converts to the smallest currency unit using exact arithmetic.
     *
     * <p>For GHS, 250.00 becomes 25000 pesewas. Refuses an amount whose minor-unit representation
     * is not a whole number rather than rounding it: an amount that is not a whole number of
     * pesewas cannot be charged, so it is a bug upstream.
     */
    public long toMinorUnits() {
        BigDecimal minor = amount.movePointRight(minorUnitDigits());
        try {
            return minor.longValueExact();
        } catch (ArithmeticException e) {
            throw new IllegalStateException(
                    "amount " + amount.toPlainString() + " is not a whole number of "
                            + currency.getCurrencyCode() + " minor units", e);
        }
    }

    public static Money fromMinorUnits(long minorUnits, Currency currency) {
        return new Money(BigDecimal.valueOf(minorUnits, currency.getDefaultFractionDigits()), currency);
    }

    public Money plus(Money other) {
        requireSameCurrency(other);
        return new Money(amount.add(other.amount), currency);
    }

    public Money minus(Money other) {
        requireSameCurrency(other);
        return new Money(amount.subtract(other.amount), currency);
    }

    public Money multipliedBy(BigDecimal factor) {
        Objects.requireNonNull(factor, "factor");
        return new Money(amount.multiply(factor).setScale(SCALE, RoundingMode.HALF_UP), currency);
    }

    public boolean isZero() {
        return amount.signum() == 0;
    }

    public boolean isNegative() {
        return amount.signum() < 0;
    }

    public boolean isPositive() {
        return amount.signum() > 0;
    }

    public boolean isGreaterThan(Money other) {
        requireSameCurrency(other);
        return amount.compareTo(other.amount) > 0;
    }

    public boolean isLessThan(Money other) {
        requireSameCurrency(other);
        return amount.compareTo(other.amount) < 0;
    }

    /**
     * Percentage of this amount, rounded HALF_UP at scale 2.
     *
     * <p>This is the documented rounding point for commission: the result is rounded once here,
     * and the net is always computed by subtraction so the parts sum to the original exactly.
     */
    public Money percentage(BigDecimal percentageRate) {
        Objects.requireNonNull(percentageRate, "percentageRate");
        if (percentageRate.signum() < 0) {
            throw new IllegalArgumentException("percentage rate cannot be negative");
        }
        return new Money(
                amount.multiply(percentageRate).divide(BigDecimal.valueOf(100), SCALE, RoundingMode.HALF_UP),
                currency);
    }

    private void requireSameCurrency(Money other) {
        Objects.requireNonNull(other, "other");
        if (!currency.equals(other.currency)) {
            throw new CurrencyMismatchException(currency, other.currency);
        }
    }

    @Override
    public int compareTo(Money other) {
        requireSameCurrency(other);
        return amount.compareTo(other.amount);
    }

    @Override
    public String toString() {
        return amount.toPlainString() + " " + currency.getCurrencyCode();
    }
}
