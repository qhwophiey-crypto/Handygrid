package com.handygrid.payment.repository;

import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Payment persistence. Lookups are always by reference or by an id the caller already
 * owns; a query never trusts a client-supplied booking or customer id.
 */
public interface PaymentRepository extends JpaRepository<Payment, Integer> {

    Optional<Payment> findByGatewayReference(String gatewayReference);

    /**
     * Finds an in-flight payment for a booking, used to make initialise idempotent. A repeat
     * request while one of these statuses is current returns the existing payment rather than
     * creating a second charge.
     */
    Optional<Payment> findFirstByBookingIdAndStatusInOrderByCreatedAtDesc(
            Integer bookingId, Collection<PaymentStatus> statuses);

    Optional<Payment> findFirstByBookingIdOrderByCreatedAtDesc(Integer bookingId);

    boolean existsByBookingIdAndStatus(Integer bookingId, PaymentStatus status);

    Optional<Payment> findByIdempotencyKey(String idempotencyKey);

    Page<Payment> findByCustomerIdOrderByCreatedAtDesc(Integer customerId, Pageable pageable);

    Page<Payment> findByCustomerIdAndStatusOrderByCreatedAtDesc(
            Integer customerId, PaymentStatus status, Pageable pageable);

    List<Payment> findByStatusOrderByCreatedAtAsc(PaymentStatus status);
}
