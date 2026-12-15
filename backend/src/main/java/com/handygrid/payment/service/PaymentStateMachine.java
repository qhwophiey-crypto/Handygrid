package com.handygrid.payment.service;

import com.handygrid.payment.entity.PaymentStatus;
import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The single source of truth for which payment status transitions are legal.
 *
 * <p>Every status change in the payment module goes through {@link #requireTransition}. The
 * allowed set is deliberately smaller than "anything to anything": in particular a payment can
 * never jump from {@code INITIALIZED} straight to {@code SUCCESS} — it must be observed as
 * {@code PENDING} by a server-side verification or a verified webhook first. That single rule is
 * the blueprint's "payment status changes only after server-side gateway verification".
 *
 * <p>Terminal states ({@code REFUNDED}, {@code CANCELLED}, {@code FAILED}) have no outgoing edges.
 */
public final class PaymentStateMachine {

    private static final Map<PaymentStatus, Set<PaymentStatus>> ALLOWED = build();

    private PaymentStateMachine() {
    }

    private static Map<PaymentStatus, Set<PaymentStatus>> build() {
        Map<PaymentStatus, Set<PaymentStatus>> map = new EnumMap<>(PaymentStatus.class);

        // INITIALIZED: the gateway has been asked for a charge but has not reported a definite
        // result. It may still be pending, may already have failed, or may have been abandoned.
        map.put(PaymentStatus.INITIALIZED, EnumSet.of(
                PaymentStatus.PENDING,
                PaymentStatus.FAILED,
                PaymentStatus.CANCELLED));

        // PENDING: the gateway is processing. Success and failure are both possible, and a
        // stale pending payment may be expired by a scheduled job.
        map.put(PaymentStatus.PENDING, EnumSet.of(
                PaymentStatus.SUCCESS,
                PaymentStatus.FAILED,
                PaymentStatus.CANCELLED));

        // SUCCESS: money has moved. It can now only be refunded, fully or partially.
        map.put(PaymentStatus.SUCCESS, EnumSet.of(
                PaymentStatus.PARTIALLY_REFUNDED,
                PaymentStatus.REFUNDED));

        // PARTIALLY_REFUNDED: more refunds may follow until the amount is exhausted.
        map.put(PaymentStatus.PARTIALLY_REFUNDED, EnumSet.of(
                PaymentStatus.PARTIALLY_REFUNDED,
                PaymentStatus.REFUNDED));

        // Terminal states.
        map.put(PaymentStatus.FAILED, EnumSet.noneOf(PaymentStatus.class));
        map.put(PaymentStatus.CANCELLED, EnumSet.noneOf(PaymentStatus.class));
        map.put(PaymentStatus.REFUNDED, EnumSet.noneOf(PaymentStatus.class));

        return Collections.unmodifiableMap(map);
    }

    public static boolean isAllowed(PaymentStatus from, PaymentStatus to) {
        if (from == null || to == null) {
            throw new IllegalArgumentException("statuses must not be null");
        }
        return ALLOWED.getOrDefault(from, Set.of()).contains(to);
    }

    /**
     * Returns {@code to} if the transition is legal, otherwise throws.
     *
     * @throws IllegalPaymentTransitionException when the transition is not allowed
     */
    public static PaymentStatus requireTransition(PaymentStatus from, PaymentStatus to) {
        if (!isAllowed(from, to)) {
            throw new IllegalPaymentTransitionException(from, to);
        }
        return to;
    }

    /** Every legal target from {@code from}; empty for a terminal state. */
    public static Set<PaymentStatus> allowedTargets(PaymentStatus from) {
        return Collections.unmodifiableSet(ALLOWED.getOrDefault(from, Set.of()));
    }
}
