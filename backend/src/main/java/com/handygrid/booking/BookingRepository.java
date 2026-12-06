package com.handygrid.booking;

import com.handygrid.booking.entity.Booking;
 develop
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {

import com.handygrid.booking.entity.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Integer> {

    Optional<Booking> findByPublicId(String publicId);

    Optional<Booking> findByBookingReference(String bookingReference);

    List<Booking> findByCustomerIdOrderByCreatedAtDesc(Integer customerId);

    List<Booking> findByProviderIdOrderByCreatedAtDesc(Integer providerId);

    List<Booking> findByCustomerIdAndStatusOrderByCreatedAtDesc(
        Integer customerId, BookingStatus status
    );

    List<Booking> findByProviderIdAndStatusOrderByCreatedAtDesc(
        Integer providerId, BookingStatus status
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Booking b WHERE b.id = :id")
    Optional<Booking> findByIdForUpdate(@Param("id") Integer id);

    @Query("""
        SELECT COUNT(b) > 0
        FROM Booking b
        WHERE b.providerId = :providerId
          AND b.status IN :statuses
          AND b.scheduledStart < :requestedEnd
          AND COALESCE(b.scheduledEnd, b.scheduledStart) > :requestedStart
        """)
    boolean hasProviderConflict(
        @Param("providerId") Integer providerId,
        @Param("requestedStart") LocalDateTime requestedStart,
        @Param("requestedEnd") LocalDateTime requestedEnd,
        @Param("statuses") List<BookingStatus> statuses
    );
main
}
