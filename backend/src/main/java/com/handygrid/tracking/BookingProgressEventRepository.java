package com.handygrid.tracking;

import com.handygrid.tracking.entity.BookingProgressEvent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingProgressEventRepository extends JpaRepository<BookingProgressEvent, Integer> {

    List<BookingProgressEvent> findByBookingIdOrderByCreatedAtAsc(Integer bookingId);
}