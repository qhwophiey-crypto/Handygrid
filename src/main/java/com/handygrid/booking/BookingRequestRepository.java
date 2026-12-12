package com.handygrid.booking;

import com.handygrid.booking.entity.BookingRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface BookingRequestRepository
        extends JpaRepository<BookingRequest, Integer> {

    Optional<BookingRequest> findByBookingId(Integer bookingId);
}
