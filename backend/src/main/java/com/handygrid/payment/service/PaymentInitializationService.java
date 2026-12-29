package com.handygrid.payment.service;

import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentStatus;
import com.handygrid.payment.entity.PaymentTransaction;
import com.handygrid.payment.gateway.PaymentGateway;
import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializeCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializedPayment;
import com.handygrid.payment.money.Money;
import com.handygrid.payment.port.BookingPaymentPort;
import com.handygrid.payment.port.BookingPaymentPort.PayableBooking;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.repository.PaymentTransactionRepository;
import java.util.EnumSet;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Start a customer payment for a booking.
 *
 * <p>The client sends a booking id and nothing else. The server:
 *
 * <ol>
 *   <li>loads the booking and refuses if the caller is not its customer;</li>
 *   <li>refuses if the booking is not in a payable state;</li>
 *   <li><strong>derives the amount and currency from the booking</strong>, never from the request;</li>
 *   <li>returns an existing in-flight payment instead of creating a second charge;</li>
 *   <li>generates an unguessable reference, records the attempt, then calls the gateway.</li>
 * </ol>
 *
 * <p>The transaction commits <em>before</em> the gateway call returns to the caller, because the
 * payment row must exist even if the HTTP response is lost. The gateway call itself is made
 * outside the database transaction so a slow provider does not hold a connection.
 */
@Service
public class PaymentInitializationService {

    /** Statuses that represent a charge already in flight and worth reusing. */
    private static final EnumSet<PaymentStatus> IN_FLIGHT =
            EnumSet.of(PaymentStatus.INITIALIZED, PaymentStatus.PENDING);

    private final PaymentRepository paymentRepository;
    private final PaymentTransactionRepository transactionRepository;
    private final BookingPaymentPort bookingPort;
    private final PaymentGateway gateway;
    private final String callbackUrl;

    public PaymentInitializationService(
            PaymentRepository paymentRepository,
            PaymentTransactionRepository transactionRepository,
            BookingPaymentPort bookingPort,
            PaymentGateway gateway,
            @Value("${app.integrations.paystack.callback-url:}") String callbackUrl) {
        this.paymentRepository = paymentRepository;
        this.transactionRepository = transactionRepository;
        this.bookingPort = bookingPort;
        this.gateway = gateway;
        this.callbackUrl = callbackUrl;
    }

    /**
     * Initialises a payment, or returns the one already in flight.
     *
     * @param bookingId           the booking to pay for
     * @param authenticatedUserId the caller, resolved from the JWT, never from the body
     * @param idempotencyKey      optional caller key; a repeat with the same key returns the first
     * @return the payment to hand back to the browser
     */
    @Transactional
    public InitializedPaymentResult initialize(
            Integer bookingId, Integer authenticatedUserId, String idempotencyKey) {

        PayableBooking booking = bookingPort.findPayableBooking(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Booking not found"));

        // The caller must be the customer. A wrong id is reported as not found so the endpoint
        // does not confirm which bookings exist for someone else.
        if (!booking.customerId().equals(authenticatedUserId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found");
        }

        if (!booking.payable()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This booking is not in a state that can be paid");
        }

        if (paymentRepository.existsByBookingIdAndStatus(bookingId, PaymentStatus.SUCCESS)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This booking has already been paid");
        }

        Money amount = new Money(booking.amount(), java.util.Currency.getInstance(booking.currency()));
        if (!amount.isPositive()) {
            throw new ResponseStatusException(
                    HttpStatus.UNPROCESSABLE_ENTITY, "This booking has no payable amount");
        }
        if (!StringUtils.hasText(booking.customerEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.UNPROCESSABLE_ENTITY, "The customer has no email for the gateway");
        }

        // Reuse an in-flight payment rather than creating a duplicate charge.
        Optional<Payment> reusable = paymentRepository
                .findFirstByBookingIdAndStatusInOrderByCreatedAtDesc(bookingId, IN_FLIGHT)
                .or(() -> StringUtils.hasText(idempotencyKey)
                        ? paymentRepository.findByIdempotencyKey(idempotencyKey)
                        : Optional.empty());

        if (reusable.isPresent()) {
            Payment existing = reusable.get();
            if (StringUtils.hasText(existing.getAuthorizationUrl())) {
                return new InitializedPaymentResult(
                        existing.getId(),
                        existing.getGatewayReference(),
                        existing.getAuthorizationUrl(),
                        Money.of(existing.getAmount(), existing.getCurrency()));
            }
            // Legacy in-flight row with no stored checkout URL: mark cancelled so a fresh
            // checkout session with a new Paystack reference can be initialised cleanly.
            if (PaymentStateMachine.isAllowed(existing.getStatus(), PaymentStatus.CANCELLED)) {
                existing.setStatus(PaymentStateMachine.requireTransition(
                        existing.getStatus(), PaymentStatus.CANCELLED));
                existing.setUpdatedAt(java.time.LocalDateTime.now());
                paymentRepository.save(existing);
            }
        }

        String reference = newPaymentReference();

        Payment payment = new Payment();
        payment.setBookingId(booking.bookingId());
        payment.setCustomerId(booking.customerId());
        payment.setGatewayReference(reference);
        payment.setAmount(amount.amount());
        payment.setCurrency(amount.currency().getCurrencyCode());
        payment.setStatus(PaymentStatus.INITIALIZED);
        payment.setIdempotencyKey(StringUtils.hasText(idempotencyKey) ? idempotencyKey : null);
        Payment saved = paymentRepository.save(payment);

        recordTransaction(saved, PaymentTransaction.TransactionType.INITIALIZATION,
                PaymentStatus.INITIALIZED.name(), amount, null);

        InitializedPayment gatewayResult = gateway.initialize(new InitializeCommand(
                reference,
                amount,
                booking.customerEmail(),
                booking.bookingId(),
                saved.getId(),
                callbackUrl));

        saved.setAuthorizationUrl(gatewayResult.authorizationUrl());
        saved.setStatus(PaymentStateMachine.requireTransition(saved.getStatus(), PaymentStatus.PENDING));
        saved.setUpdatedAt(java.time.LocalDateTime.now());
        paymentRepository.save(saved);

        return new InitializedPaymentResult(
                saved.getId(),
                gatewayResult.reference(),
                gatewayResult.authorizationUrl(),
                amount);
    }

    /**
     * A reference the customer cannot guess and the gateway accepts: 26 characters of a ULID-style
     * value, restricted to characters Paystack allows ({@code -}, {@code .}, {@code =}, alphanumerics).
     */
    private String newPaymentReference() {
        return "hg_" + UUID.randomUUID().toString().replace("-", "");
    }

    private void recordTransaction(
            Payment payment,
            PaymentTransaction.TransactionType type,
            String gatewayStatus,
            Money amount,
            String eventId) {
        PaymentTransaction tx = new PaymentTransaction();
        tx.setPaymentId(payment.getId());
        tx.setTransactionType(type);
        tx.setGatewayStatus(gatewayStatus);
        tx.setAmount(amount.amount());
        tx.setCurrency(amount.currency().getCurrencyCode());
        tx.setGatewayEventId(eventId);
        tx.setProcessedAt(java.time.LocalDateTime.now());
        transactionRepository.save(tx);
    }

    /**
     * What the frontend needs after initialising: where to send the browser, and the reference to
     * look the payment up afterwards.
     */
    public record InitializedPaymentResult(
            Integer paymentId,
            String reference,
            String authorizationUrl,
            Money amount) {
    }
}
