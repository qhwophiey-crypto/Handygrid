package com.handygrid.payment.money;

import java.util.Currency;
import java.util.Objects;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Thrown when arithmetic or comparison is attempted between two different currencies.
 */
public class CurrencyMismatchException extends RuntimeException {

    private final Currency expected;
    private final Currency actual;

    public CurrencyMismatchException(Currency expected, Currency actual) {
        super("currency mismatch: " + Objects.requireNonNull(expected).getCurrencyCode()
                + " vs " + Objects.requireNonNull(actual).getCurrencyCode());
        this.expected = expected;
        this.actual = actual;
    }

    public Currency expected() {
        return expected;
    }

    public Currency actual() {
        return actual;
    }
}
