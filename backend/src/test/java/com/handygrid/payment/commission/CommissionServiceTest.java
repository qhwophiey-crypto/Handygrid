package com.handygrid.payment.commission;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import com.handygrid.payment.entity.Commission;
import com.handygrid.payment.entity.CommissionSetting;
import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.repository.CommissionRepository;
import com.handygrid.payment.repository.CommissionSettingRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove commission is copied, not invented, and never charged twice.
 */
@ExtendWith(MockitoExtension.class)
class CommissionServiceTest {

    @Mock
    private CommissionSettingRepository settingRepository;
    @Mock
    private CommissionRepository commissionRepository;

    private CommissionService service;
    private Payment payment;

    @BeforeEach
    void setUp() {
        Clock fixed = Clock.fixed(Instant.parse("2026-12-11T12:00:00Z"), ZoneOffset.UTC);
        service = new CommissionService(settingRepository, commissionRepository, fixed);

        payment = new Payment();
        payment.setId(5);
        payment.setBookingId(9);
        payment.setAmount(new BigDecimal("250.00"));
        payment.setCurrency("GHS");

        lenient().when(commissionRepository.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    private CommissionSetting setting(String rate) {
        CommissionSetting s = new CommissionSetting();
        s.setId(1);
        s.setCommissionName("Pilot");
        s.setPercentageRate(new BigDecimal(rate));
        s.setActive(true);
        return s;
    }

    @Test
    void computesCommissionFromTheActiveSetting() {
        when(settingRepository.findEffectiveAt(any())).thenReturn(List.of(setting("10.00")));
        when(commissionRepository.findByPaymentId(5)).thenReturn(Optional.empty());

        Commission result = service.recordFor(payment);

        assertThat(result.getGrossAmount()).isEqualByComparingTo("250.00");
        assertThat(result.getPercentageRate()).isEqualByComparingTo("10.00");
        assertThat(result.getCommissionAmount()).isEqualByComparingTo("25.00");
        assertThat(result.getProviderNetAmount()).isEqualByComparingTo("225.00");
        assertThat(result.getStatus()).isEqualTo(Commission.Status.PENDING);
    }

    @Test
    void copiesTheRateOntoTheRecord() {
        when(settingRepository.findEffectiveAt(any())).thenReturn(List.of(setting("7.50")));
        when(commissionRepository.findByPaymentId(5)).thenReturn(Optional.empty());

        Commission result = service.recordFor(payment);

        // The stored rate is what this payment was charged, not a live lookup.
        assertThat(result.getPercentageRate()).isEqualByComparingTo("7.50");
    }

    @Test
    void refusesWhenNoRateIsConfigured() {
        when(settingRepository.findEffectiveAt(any())).thenReturn(List.of());

        assertThatThrownBy(() -> service.recordFor(payment))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("409")
                .hasMessageContaining("No commission rate");
    }

    @Test
    void refusesWhenTwoRatesOverlapRatherThanGuessing() {
        when(settingRepository.findEffectiveAt(any()))
                .thenReturn(List.of(setting("10.00"), setting("15.00")));

        assertThatThrownBy(() -> service.recordFor(payment))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("ambiguous");
    }

    @Test
    void returnsTheExistingRowInsteadOfChargingTwice() {
        Commission existing = new Commission();
        existing.setId(99);
        existing.setPaymentId(5);
        when(commissionRepository.findByPaymentId(5)).thenReturn(Optional.of(existing));

        Commission result = service.recordFor(payment);

        assertThat(result).isSameAs(existing);
        org.mockito.Mockito.verify(commissionRepository, org.mockito.Mockito.never())
                .save(any());
    }

    @Test
    void rejectsAnOutOfRangeRateWhenCreatingASetting() {
        assertThatThrownBy(() -> service.createSetting(
                "bad", new BigDecimal("150.00"), LocalDateTime.now(), null, 1))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("between 0 and 100");
    }

    @Test
    void rejectsAnOverlappingWindowWhenCreatingASetting() {
        when(settingRepository.findOverlapping(any(), any(), any()))
                .thenReturn(List.of(setting("10.00")));

        assertThatThrownBy(() -> service.createSetting(
                "overlap", new BigDecimal("12.00"), LocalDateTime.now(), null, 1))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("overlaps");
    }
}
