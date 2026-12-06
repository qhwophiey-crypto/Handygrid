package com.handygrid.booking;

import com.handygrid.booking.entity.BookingLocationSnapshot;

import java.util.Optional;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface BookingLocationSnapshotRepository extends JpaRepository<BookingLocationSnapshot, Long> {
    @Query("select s from BookingLocationSnapshot s where s.booking.id=:bookingId and (s.booking.customer.id=:userId or s.booking.provider.id=:userId)")
    Optional<BookingLocationSnapshot> findAuthorized(@Param("bookingId") Long bookingId, @Param("userId") Long userId);
}
