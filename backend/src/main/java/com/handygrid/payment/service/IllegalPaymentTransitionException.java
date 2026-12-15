package com.handygrid.payment.service;

import com.handygrid.payment.entity.PaymentStatus;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Thrown when a payment status change is attempted that the state machine forbids.
 */
public class IllegalPaymentTransitionException extends RuntimeException {

    private final PaymentStatus from;
    private final PaymentStatus to;

    public IllegalPaymentTransitionException(PaymentStatus from, PaymentStatus to) {
        super("illegal payment transition: " + from + " -> " + to);
        this.from = from;
        this.to = to;
    }

    public PaymentStatus from() {
        return from;
    }

    public PaymentStatus to() {
        return to;
    }
}
