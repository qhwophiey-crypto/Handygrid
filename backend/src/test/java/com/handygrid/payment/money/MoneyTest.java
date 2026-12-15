package com.handygrid.payment.money;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Currency;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove the money rules — scale, currency safety, exact minor-unit conversion and
 * the single documented rounding point for commission.
 */
class MoneyTest {

    private static final Currency GHS = Currency.getInstance("GHS");

    @Test
    void normalisesToScaleTwo() {
        assertThat(Money.ghs("10").amount().scale()).isEqualTo(2);
        assertThat(Money.ghs("10").amount()).isEqualByComparingTo("10.00");
        assertThat(Money.ghs("10.5").amount()).isEqualByComparingTo("10.50");
    }

    @Test
    void rejectsMoreThanTwoDecimalPlaces() {
        assertThatThrownBy(() -> Money.ghs("1.005"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("more than 2 decimal places");
    }

    @Test
    void acceptsTrailingZeroesBeyondScaleTwo() {
        // 10.5000 is exactly representable at scale 2; it must not be rejected.
        assertThat(Money.ghs("10.5000").amount()).isEqualByComparingTo("10.50");
    }

    @Test
    void rejectsNullAmountOrCurrency() {
        assertThatThrownBy(() -> new Money(null, GHS)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> new Money(BigDecimal.ONE, null)).isInstanceOf(NullPointerException.class);
    }

    @ParameterizedTest
    @CsvSource({
            "0.01, 1",
            "0.10, 10",
            "1.00, 100",
            "250.00, 25000",
            "999999.99, 99999999",
            "1000000.00, 100000000"
    })
    void convertsToPesewasExactly(String amount, long expectedPesewas) {
        assertThat(Money.ghs(amount).toMinorUnits()).isEqualTo(expectedPesewas);
    }

    @Test
    void roundTripsThroughMinorUnits() {
        Money original = Money.ghs("1234.56");
        assertThat(Money.fromMinorUnits(original.toMinorUnits(), GHS)).isEqualTo(original);
    }

    @Test
    void addsAndSubtractsWithinOneCurrency() {
        assertThat(Money.ghs("10.00").plus(Money.ghs("2.50"))).isEqualTo(Money.ghs("12.50"));
        assertThat(Money.ghs("10.00").minus(Money.ghs("2.50"))).isEqualTo(Money.ghs("7.50"));
    }

    @Test
    void refusesArithmeticAcrossCurrencies() {
        Money ghs = Money.ghs("10.00");
        Money ngn = Money.of("10.00", "NGN");

        assertThatThrownBy(() -> ghs.plus(ngn)).isInstanceOf(CurrencyMismatchException.class);
        assertThatThrownBy(() -> ghs.minus(ngn)).isInstanceOf(CurrencyMismatchException.class);
        assertThatThrownBy(() -> ghs.isGreaterThan(ngn)).isInstanceOf(CurrencyMismatchException.class);
        assertThatThrownBy(() -> ghs.compareTo(ngn)).isInstanceOf(CurrencyMismatchException.class);
    }

    @Test
    void percentageRoundsHalfUpOnce() {
        // 10% of 0.05 = 0.005 -> HALF_UP -> 0.01
        assertThat(Money.ghs("0.05").percentage(new BigDecimal("10.00"))).isEqualTo(Money.ghs("0.01"));
        // 10% of 0.04 = 0.004 -> 0.00
        assertThat(Money.ghs("0.04").percentage(new BigDecimal("10.00"))).isEqualTo(Money.ghs("0.00"));
        // 10% of 99.99 = 9.999 -> 10.00
        assertThat(Money.ghs("99.99").percentage(new BigDecimal("10.00"))).isEqualTo(Money.ghs("10.00"));
    }

    @Test
    void percentageOfZeroAndHundredAreExact() {
        assertThat(Money.ghs("250.00").percentage(BigDecimal.ZERO)).isEqualTo(Money.ghs("0.00"));
        assertThat(Money.ghs("250.00").percentage(new BigDecimal("100.00"))).isEqualTo(Money.ghs("250.00"));
    }

    @Test
    void rejectsNegativePercentageRate() {
        assertThatThrownBy(() -> Money.ghs("10.00").percentage(new BigDecimal("-1.00")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void commissionAndNetAlwaysSumToGross() {
        // The invariant the whole commission feature rests on.
        for (String gross : new String[]{"0.01", "1.00", "99.99", "1000.00", "1000000.00"}) {
            for (String rate : new String[]{"0.00", "1.50", "10.00", "33.33", "100.00"}) {
                Money grossMoney = Money.ghs(gross);
                Money commission = grossMoney.percentage(new BigDecimal(rate));
                Money net = grossMoney.minus(commission);
                assertThat(commission.plus(net))
                        .as("gross %s at rate %s%%", gross, rate)
                        .isEqualTo(grossMoney);
            }
        }
    }

    @Test
    void signHelpersAreCorrect() {
        assertThat(Money.ghs("0.00").isZero()).isTrue();
        assertThat(Money.ghs("0.00").isNegative()).isFalse();
        assertThat(Money.ghs("-1.00").isNegative()).isTrue();
        assertThat(Money.ghs("1.00").isPositive()).isTrue();
    }

    @Test
    void equalityIsByValueNotReference() {
        assertThat(Money.ghs("10.00")).isEqualTo(Money.ghs("10.0"));
        assertThat(Money.ghs("10.00").hashCode()).isEqualTo(Money.ghs("10.0").hashCode());
    }

    @Test
    void toStringIsHumanReadable() {
        assertThat(Money.ghs("10.00")).hasToString("10.00 GHS");
    }
}
