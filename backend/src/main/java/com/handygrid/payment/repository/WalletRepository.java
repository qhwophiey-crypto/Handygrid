package com.handygrid.payment.repository;

import com.handygrid.payment.entity.Wallet;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Wallet persistence.
 *
 * <p>{@link #findByProviderIdForUpdate} is the only method any balance change may use. A
 * pessimistic row lock means two concurrent operations on one wallet serialise, so the
 * "check the balance, then debit" sequence cannot interleave and overdraw. The lock is taken for
 * the length of one short transaction and the gateway is never called while it is held.
 */
public interface WalletRepository extends JpaRepository<Wallet, Integer> {

    Optional<Wallet> findByProviderId(Integer providerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM Wallet w WHERE w.providerId = :providerId")
    Optional<Wallet> findByProviderIdForUpdate(@Param("providerId") Integer providerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM Wallet w WHERE w.id = :id")
    Optional<Wallet> findByIdForUpdate(@Param("id") Integer id);
}
