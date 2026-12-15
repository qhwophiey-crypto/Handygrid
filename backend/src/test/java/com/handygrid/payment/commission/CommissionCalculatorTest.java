package com.handygrid.payment.commission;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.handygrid.payment.money.Money;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove the commission arithmetic — one rounding point, net + commission == gross, and
 * the refund-reversal rule.
 */
class CommissionCalculatorTest {

    @Test
    void splitsGrossIntoCommissionAndNet() {
        var result = CommissionCalculator.calculate(Money.ghs("100.00"), new BigDecimal("10.00"));
        assertThat(result.commission()).isEqualTo(Money.ghs("10.00"));
        assertThat(result.net()).isEqualTo(Money.ghs("90.00"));
        assertThat(result.gross()).isEqualTo(Money.ghs("100.00"));
        assertThat(result.rate()).isEqualByComparingTo("10.00");
    }

    @ParameterizedTest
    @CsvSource({
            // gross,      rate,    expected commission
            "0.01,        10.00,   0.00",
            "0.05,        10.00,   0.01",
            "1.00,        10.00,   0.10",
            "99.99,       10.00,   10.00",
            "1000.00,     10.00,   100.00",
            "1000000.00,  10.00,   100000.00",
            "250.00,      0.00,    0.00",
            "250.00,      100.00,  250.00",
            "250.00,      33.33,   83.33"
    })
    void commissionIsRoundedOnceHalfUp(String gross, String rate, String expectedCommission) {
        var result = CommissionCalculator.calculate(Money.ghs(gross), new BigDecimal(rate));
        assertThat(result.commission()).as("commission for %s at %s%%", gross, rate)
                .isEqualTo(Money.ghs(expectedCommission));
    }

    @Test
    void netPlusCommissionAlwaysEqualsGross() {
        // Exercised for a wide spread; the Calculation constructor itself asserts this, so a
        // failure here means the invariant broke.
        String[] grosses = {"0.01", "0.04", "0.05", "1.00", "99.99", "123.45", "1000.00", "999999.99"};
        String[] rates = {"0.00", "1.50", "7.25", "10.00", "33.33", "50.00", "99.99", "100.00"};
        for (String gross : grosses) {
            for (String rate : rates) {
                var result = CommissionCalculator.calculate(Money.ghs(gross), new BigDecimal(rate));
                assertThat(result.commission().plus(result.net()))
                        .as("gross %s rate %s", gross, rate)
                        .isEqualTo(Money.ghs(gross));
            }
        }
    }

    @Test
    void rejectsNegativeRate() {
        assertThatThrownBy(() -> CommissionCalculator.calculate(
                Money.ghs("10.00"), new BigDecimal("-1.00")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("negative");
    }

    @Test
    void rejectsRateAboveOneHundred() {
        assertThatThrownBy(() -> CommissionCalculator.calculate(
                Money.ghs("10.00"), new BigDecimal("100.01")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("exceed 100");
    }

    @Test
    void zeroGrossGivesZeroCommission() {
        var result = CommissionCalculator.calculate(Money.ghs("0.00"), new BigDecimal("10.00"));
        assertThat(result.commission()).isEqualTo(Money.ghs("0.00"));
        assertThat(result.net()).isEqualTo(Money.ghs("0.00"));
    }

    // ---- refund reversal ----

    @Test
    void fullRefundReversesTheWholeCommission() {
        Money commission = Money.ghs("10.00");
        Money gross = Money.ghs("100.00");
        assertThat(CommissionCalculator.reversalFor(commission, gross, Money.ghs("100.00")))
                .isEqualTo(Money.ghs("10.00"));
    }

    @Test
    void halfRefundReversesHalfTheCommission() {
        Money commission = Money.ghs("10.00");
        Money gross = Money.ghs("100.00");
        assertThat(CommissionCalculator.reversalFor(commission, gross, Money.ghs("50.00")))
                .isEqualTo(Money.ghs("5.00"));
    }

    @Test
    void zeroRefundReversesNothing() {
        assertThat(CommissionCalculator.reversalFor(
                Money.ghs("10.00"), Money.ghs("100.00"), Money.ghs("0.00")))
                .isEqualTo(Money.ghs("0.00"));
    }

    @Test
    void reversalNeverExceedsTheOriginalCommission() {
        Money commission = Money.ghs("10.00");
        Money gross = Money.ghs("100.00");
        Money reversal = CommissionCalculator.reversalFor(commission, gross, Money.ghs("100.00"));
        assertThat(reversal.isGreaterThan(commission)).isFalse();
    }

    @Test
    void rejectsRefundLargerThanTheOriginalGross() {
        assertThatThrownBy(() -> CommissionCalculator.reversalFor(
                Money.ghs("10.00"), Money.ghs("100.00"), Money.ghs("100.01")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("cannot exceed");
    }

    @Test
    void zeroGrossReversalIsZeroNotDivisionByZero() {
        assertThat(CommissionCalculator.reversalFor(
                Money.ghs("0.00"), Money.ghs("0.00"), Money.ghs("0.00")))
                .isEqualTo(Money.ghs("0.00"));
    }
}
