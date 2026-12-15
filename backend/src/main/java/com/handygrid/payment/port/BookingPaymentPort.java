package com.handygrid.payment.port;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The payment module's view of a booking, without depending on the booking module's
 * entities or repositories.
 *
 * <p>The booking module owns bookings. Payment needs exactly three facts about one: who owns it,
 * whether it is payable, and what it costs. Reading booking's repository directly would couple
 * two modules this team develops in parallel, so the payment module declares this interface and a
 * single adapter implements it.
 *
 * <p>Every field is derived server-side. The amount here is the booking's own recorded amount, so
 * a client can never influence what is charged by sending a number.
 */
public interface BookingPaymentPort {

    /**
     * Loads the payable view of a booking.
     *
     * @return empty when no booking has that id
     */
    Optional<PayableBooking> findPayableBooking(Integer bookingId);

    /**
     * The facts payment needs about a booking.
     *
     * @param bookingId    the booking's internal id
     * @param customerId   the user who must be paying
     * @param payable      true when the booking is in a state where payment is allowed
     * @param amount       the amount to charge, derived from the booking
     * @param currency     ISO-4217 code recorded on the booking
     * @param customerEmail the customer's email, required by the gateway
     */
    record PayableBooking(
            Integer bookingId,
            Integer customerId,
            boolean payable,
            BigDecimal amount,
            String currency,
            String customerEmail) {
    }
}
