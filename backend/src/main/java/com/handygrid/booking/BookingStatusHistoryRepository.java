package com.handygrid.booking;

import com.handygrid.booking.entity.BookingStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BookingStatusHistoryRepository
        extends JpaRepository<BookingStatusHistory, Integer> {

    List<BookingStatusHistory> findByBookingIdOrderByCreatedAtAsc(Integer bookingId);
}
