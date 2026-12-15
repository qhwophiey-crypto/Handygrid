package com.handygrid.payment.repository;

import com.handygrid.payment.entity.Refund;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Refund persistence, including the "how much has already been refunded" sum.
 *
 * <p>Only {@code COMPLETED} refunds count toward the refundable total: a requested refund has not
 * moved money, and counting it would let a customer be refused a refund that was never paid.
 */
public interface RefundRepository extends JpaRepository<Refund, Integer> {

    @Query("""
            SELECT COALESCE(SUM(r.amount), 0)
            FROM Refund r
            WHERE r.paymentId = :paymentId
              AND r.status = com.handygrid.payment.entity.Refund$Status.COMPLETED
            """)
    BigDecimal sumCompletedForPayment(@Param("paymentId") Integer paymentId);

    List<Refund> findByPaymentIdOrderByCreatedAtDesc(Integer paymentId);

    boolean existsByGatewayReference(String gatewayReference);
}
