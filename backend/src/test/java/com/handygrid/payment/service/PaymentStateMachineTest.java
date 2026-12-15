package com.handygrid.payment.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.handygrid.payment.entity.PaymentStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove every legal transition is allowed and every illegal one is refused.
 *
 * <p>The most important assertion in this class is that INITIALIZED cannot jump to SUCCESS: a
 * payment must be observed as PENDING by a server-side verification or a verified webhook first.
 * That rule is what stops a client-supplied status from marking money as received.
 */
class PaymentStateMachineTest {

    @Test
    void initializedMayBecomePendingFailedOrCancelled() {
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.INITIALIZED, PaymentStatus.PENDING)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.INITIALIZED, PaymentStatus.FAILED)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.INITIALIZED, PaymentStatus.CANCELLED)).isTrue();
    }

    @Test
    void initializedMayNeverJumpStraightToSuccess() {
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.INITIALIZED, PaymentStatus.SUCCESS)).isFalse();
        assertThatThrownBy(() -> PaymentStateMachine.requireTransition(
                PaymentStatus.INITIALIZED, PaymentStatus.SUCCESS))
                .isInstanceOf(IllegalPaymentTransitionException.class)
                .hasMessageContaining("INITIALIZED")
                .hasMessageContaining("SUCCESS");
    }

    @Test
    void pendingMaySucceedFailOrExpire() {
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.PENDING, PaymentStatus.SUCCESS)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.PENDING, PaymentStatus.FAILED)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.PENDING, PaymentStatus.CANCELLED)).isTrue();
    }

    @Test
    void successMayOnlyBeRefunded() {
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.SUCCESS, PaymentStatus.PARTIALLY_REFUNDED)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.SUCCESS, PaymentStatus.REFUNDED)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.SUCCESS, PaymentStatus.FAILED)).isFalse();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.SUCCESS, PaymentStatus.CANCELLED)).isFalse();
        assertThat(PaymentStateMachine.isAllowed(PaymentStatus.SUCCESS, PaymentStatus.PENDING)).isFalse();
    }

    @Test
    void partialRefundMayContinueOrFinish() {
        assertThat(PaymentStateMachine.isAllowed(
                PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.PARTIALLY_REFUNDED)).isTrue();
        assertThat(PaymentStateMachine.isAllowed(
                PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED)).isTrue();
    }

    @ParameterizedTest
    @EnumSource(value = PaymentStatus.class, names = {"FAILED", "CANCELLED", "REFUNDED"})
    void terminalStatesHaveNoOutgoingEdges(PaymentStatus terminal) {
        assertThat(PaymentStateMachine.allowedTargets(terminal)).isEmpty();
        for (PaymentStatus target : PaymentStatus.values()) {
            assertThat(PaymentStateMachine.isAllowed(terminal, target))
                    .as("%s -> %s must be illegal", terminal, target)
                    .isFalse();
        }
    }

    @Test
    void noStateMayTransitionToItself() {
        for (PaymentStatus from : PaymentStatus.values()) {
            boolean selfAllowed = PaymentStateMachine.isAllowed(from, from);
            // PARTIALLY_REFUNDED is the single intentional exception: another partial refund
            // leaves the payment partially refunded.
            if (from == PaymentStatus.PARTIALLY_REFUNDED) {
                assertThat(selfAllowed).isTrue();
            } else {
                assertThat(selfAllowed).as("%s -> itself", from).isFalse();
            }
        }
    }

    @Test
    void everyStatusHasADefinedTransitionSet() {
        for (PaymentStatus status : PaymentStatus.values()) {
            assertThat(PaymentStateMachine.allowedTargets(status))
                    .as("transition set for %s", status)
                    .isNotNull();
        }
    }

    @Test
    void requireTransitionReturnsTargetOnSuccess() {
        assertThat(PaymentStateMachine.requireTransition(PaymentStatus.PENDING, PaymentStatus.SUCCESS))
                .isEqualTo(PaymentStatus.SUCCESS);
    }

    @Test
    void requireTransitionCarriesBothStatusesOnFailure() {
        try {
            PaymentStateMachine.requireTransition(PaymentStatus.FAILED, PaymentStatus.SUCCESS);
            assertThat(false).as("expected an exception").isTrue();
        } catch (IllegalPaymentTransitionException e) {
            assertThat(e.from()).isEqualTo(PaymentStatus.FAILED);
            assertThat(e.to()).isEqualTo(PaymentStatus.SUCCESS);
        }
    }

    @Test
    void nullStatusIsRejected() {
        assertThatThrownBy(() -> PaymentStateMachine.isAllowed(null, PaymentStatus.SUCCESS))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> PaymentStateMachine.isAllowed(PaymentStatus.PENDING, null))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
