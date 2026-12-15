package com.handygrid.payment.port;

import com.handygrid.booking.BookingRepository;
import com.handygrid.booking.entity.Booking;
import com.handygrid.user.UserRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The only place the payment module touches booking data, kept as thin as possible.
 *
 * <p>This adapter reads the booking and its customer purely to answer the questions payment asks.
 * It does not mutate a booking, and it does not expose booking entities to the rest of the payment
 * module — callers only ever see {@link BookingPaymentPort.PayableBooking}.
 *
 * <p>A booking is payable only from {@code CONFIRMED} or {@code IN_PROGRESS}. Anything else
 * (banked, cancelled, disputed) is refused before a gateway call is made, so no charge can be
 * raised against a booking that should not be paid.
 */
@Component
public class BookingPaymentAdapter implements BookingPaymentPort {

    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;

    public BookingPaymentAdapter(BookingRepository bookingRepository, UserRepository userRepository) {
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
    }

    @Override
    public Optional<PayableBooking> findPayableBooking(Integer bookingId) {
        return bookingRepository.findById(bookingId)
                .map(this::toPayableView);
    }

    private PayableBooking toPayableView(Booking booking) {
        boolean payable = switch (booking.getStatus().name()) {
            case "CONFIRMED", "IN_PROGRESS" -> true;
            default -> false;
        };

        BigDecimal amount = booking.getFinalAmount() != null
                ? booking.getFinalAmount()
                : booking.getQuotedAmount();

        String email = userRepository.findById(booking.getCustomerId())
                .map(user -> user.getEmail())
                .orElse(null);

        return new PayableBooking(
                booking.getId(),
                booking.getCustomerId(),
                payable,
                amount,
                booking.getCurrency(),
                email);
    }
}
