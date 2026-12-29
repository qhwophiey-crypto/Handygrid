package com.handygrid.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.handygrid.payment.gateway.FakePaymentGateway;
import com.handygrid.payment.port.BookingPaymentPort;
import com.handygrid.payment.port.BookingPaymentPort.PayableBooking;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.repository.PaymentTransactionRepository;
import com.handygrid.payment.service.PaymentInitializationService;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove the initialise rules that stop the client influencing what is charged.
 */
@ExtendWith(MockitoExtension.class)
class PaymentInitializationServiceTest {

    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private PaymentTransactionRepository transactionRepository;
    @Mock
    private BookingPaymentPort bookingPort;

    private FakePaymentGateway gateway;
    private PaymentInitializationService service;

    @BeforeEach
    void setUp() {
        gateway = new FakePaymentGateway();
        gateway.reset();
        service = new PaymentInitializationService(
                paymentRepository, transactionRepository, bookingPort, gateway, "http://cb");
    }

    private PayableBooking booking(int customerId, boolean payable, String amount) {
        return new PayableBooking(10, customerId, payable,
                new BigDecimal(amount), "GHS", "customer@example.com");
    }

    @Test
    void refusesWhenTheBookingBelongsToAnotherCustomer() {
        when(bookingPort.findPayableBooking(10))
                .thenReturn(Optional.of(booking(99, true, "100.00")));

        assertThatThrownBy(() -> service.initialize(10, 1, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("404");
    }

    @Test
    void refusesWhenTheBookingIsNotPayable() {
        when(bookingPort.findPayableBooking(10))
                .thenReturn(Optional.of(booking(1, false, "100.00")));

        assertThatThrownBy(() -> service.initialize(10, 1, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("409");
    }

    @Test
    void refusesAZeroAmountBooking() {
        when(bookingPort.findPayableBooking(10))
                .thenReturn(Optional.of(booking(1, true, "0.00")));

        assertThatThrownBy(() -> service.initialize(10, 1, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("422");
    }

    @Test
    void refusesAnUnknownBooking() {
        when(bookingPort.findPayableBooking(10)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.initialize(10, 1, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("404");
    }

    @Test
    void derivesTheAmountFromTheBookingAndCallsTheGateway() {
        when(bookingPort.findPayableBooking(10))
                .thenReturn(Optional.of(booking(1, true, "250.00")));
        when(paymentRepository.save(any())).thenAnswer(i -> {
            var p = (com.handygrid.payment.entity.Payment) i.getArgument(0);
            p.setId(42);
            return p;
        });
        when(paymentRepository.findFirstByBookingIdAndStatusInOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Optional.empty());

        var result = service.initialize(10, 1, null);

        assertThat(result.paymentId()).isEqualTo(42);
        assertThat(result.amount().toMinorUnits()).isEqualTo(25_000L);
        assertThat(result.authorizationUrl()).isNotBlank();
        assertThat(gateway.chargeCount()).isEqualTo(1);
        assertThat(gateway.hasCharge(result.reference())).isTrue();
    }

    @Test
    void reusesStoredAuthorizationUrlForInFlightPayment() {
        var existing = new com.handygrid.payment.entity.Payment();
        existing.setId(55);
        existing.setBookingId(10);
        existing.setCustomerId(1);
        existing.setGatewayReference("hg_existing_ref");
        existing.setAmount(new BigDecimal("250.00"));
        existing.setCurrency("GHS");
        existing.setStatus(com.handygrid.payment.entity.PaymentStatus.PENDING);
        existing.setAuthorizationUrl("https://checkout.paystack.com/existing-code");

        when(bookingPort.findPayableBooking(10))
                .thenReturn(Optional.of(booking(1, true, "250.00")));
        when(paymentRepository.findFirstByBookingIdAndStatusInOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Optional.of(existing));

        var result = service.initialize(10, 1, null);

        assertThat(result.paymentId()).isEqualTo(55);
        assertThat(result.reference()).isEqualTo("hg_existing_ref");
        assertThat(result.authorizationUrl()).isEqualTo("https://checkout.paystack.com/existing-code");
        assertThat(gateway.chargeCount()).isZero();
    }

    @Test
    void refusesBookingThatIsAlreadyPaid() {
        when(bookingPort.findPayableBooking(10))
                .thenReturn(Optional.of(booking(1, true, "250.00")));
        when(paymentRepository.existsByBookingIdAndStatus(10, com.handygrid.payment.entity.PaymentStatus.SUCCESS))
                .thenReturn(true);

        assertThatThrownBy(() -> service.initialize(10, 1, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("409");
    }
}
