package com.handygrid.payment.repository;

import com.handygrid.payment.entity.PaymentTransaction;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Transaction trail persistence.
 *
 * <p>{@link #existsByGatewayEventId} is the webhook deduplication check: the unique constraint on
 * the column is the real guarantee, and this method lets the caller answer a duplicate with a
 * cheap 200 instead of relying on a constraint violation.
 */
public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Integer> {

    boolean existsByGatewayEventId(String gatewayEventId);

    Optional<PaymentTransaction> findByGatewayEventId(String gatewayEventId);
}
