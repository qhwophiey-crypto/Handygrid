package com.handygrid.payment.repository;

import com.handygrid.payment.entity.Commission;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Commission record persistence.
 *
 * <p>The unique {@code (booking_id, payment_id)} constraint is the real guarantee that one payment
 * is never charged commission twice, even if a webhook and a verify race. The lookup method lets
 * the happy path answer "already recorded" without provoking a constraint violation.
 */
public interface CommissionRepository extends JpaRepository<Commission, Integer> {

    Optional<Commission> findByPaymentId(Integer paymentId);

    boolean existsByPaymentId(Integer paymentId);
}
