package com.handygrid.payment.repository;

import com.handygrid.payment.entity.WalletTransaction;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Wallet ledger persistence. This repository is append-only in practice: nothing in the
 * module calls delete on it, and a row is never rewritten.
 */
public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, Integer> {

    Optional<WalletTransaction> findByIdempotencyKey(String idempotencyKey);

    boolean existsByIdempotencyKey(String idempotencyKey);

    Page<WalletTransaction> findByWalletIdOrderByCreatedAtDesc(Integer walletId, Pageable pageable);
}
