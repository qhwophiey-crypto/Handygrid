package com.handygrid.payment.wallet;

import com.handygrid.payment.entity.Wallet;
import com.handygrid.payment.entity.WalletTransaction;
import com.handygrid.payment.entity.WalletTransaction.Bucket;
import com.handygrid.payment.entity.WalletTransaction.Direction;
import com.handygrid.payment.entity.WalletTransaction.Type;
import com.handygrid.payment.repository.WalletRepository;
import com.handygrid.payment.repository.WalletTransactionRepository;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Move money in a wallet, always as one ledger row plus one balance change, under a lock.
 *
 * <p>This class is the only thing in the module permitted to change a balance. Everything else
 * calls {@link #credit} or {@link #debit}, which guarantee four properties together:
 *
 * <ol>
 *   <li>the wallet row is locked for the change, so concurrent operations serialise;</li>
 *   <li>exactly one ledger row is written per balance change, with a unique reference;</li>
 *   <li>an idempotency key makes a repeat a no-op rather than a second movement;</li>
 *   <li>a debit that would go below zero is refused, never clamped.</li>
 * </ol>
 *
 * <p>The database backs these up: {@code wallets} has a CHECK constraint (V14) that refuses a
 * negative balance, and the ledger columns are unique.
 */
@Service
public class WalletLedgerService {

    private final WalletRepository walletRepository;
    private final WalletTransactionRepository transactionRepository;

    public WalletLedgerService(
            WalletRepository walletRepository,
            WalletTransactionRepository transactionRepository) {
        this.walletRepository = walletRepository;
        this.transactionRepository = transactionRepository;
    }

    /**
     * Credits a bucket.
     *
     * @param idempotencyKey a stable key for this movement; a repeat is a no-op
     */
    @Transactional
    public WalletTransaction credit(
            Integer walletId,
            Bucket bucket,
            BigDecimal amount,
            Type type,
            String idempotencyKey,
            Integer paymentId,
            Integer bookingId,
            String description) {

        return move(walletId, bucket, amount, type, Direction.CREDIT,
                idempotencyKey, paymentId, bookingId, description);
    }

    /**
     * Debits a bucket, refusing to go negative.
     *
     * @throws ResponseStatusException 409 when the bucket does not hold enough
     */
    @Transactional
    public WalletTransaction debit(
            Integer walletId,
            Bucket bucket,
            BigDecimal amount,
            Type type,
            String idempotencyKey,
            Integer paymentId,
            Integer bookingId,
            String description) {

        return move(walletId, bucket, amount, type, Direction.DEBIT,
                idempotencyKey, paymentId, bookingId, description);
    }

    private WalletTransaction move(
            Integer walletId,
            Bucket bucket,
            BigDecimal amount,
            Type type,
            Direction direction,
            String idempotencyKey,
            Integer paymentId,
            Integer bookingId,
            String description) {

        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("ledger amount must be greater than zero");
        }

        // A repeat of the same logical movement is not an error; it is a no-op.
        if (idempotencyKey != null) {
            var existing = transactionRepository.findByIdempotencyKey(idempotencyKey);
            if (existing.isPresent()) {
                return existing.get();
            }
        }

        Wallet wallet = walletRepository.findByIdForUpdate(walletId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Wallet not found"));

        BigDecimal current = balanceOf(wallet, bucket);
        BigDecimal updated = direction == Direction.CREDIT
                ? current.add(amount)
                : current.subtract(amount);

        if (updated.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Insufficient " + bucket.name().toLowerCase() + " balance");
        }

        setBalance(wallet, bucket, updated);
        walletRepository.save(wallet);

        WalletTransaction tx = new WalletTransaction();
        tx.setWalletId(walletId);
        tx.setPaymentId(paymentId);
        tx.setBookingId(bookingId);
        tx.setTransactionReference(reference());
        tx.setTransactionType(type);
        tx.setBalanceBucket(bucket);
        tx.setDirection(direction);
        tx.setAmount(amount);
        tx.setCurrency(wallet.getCurrency());
        tx.setDescription(description);
        tx.setIdempotencyKey(idempotencyKey);
        return transactionRepository.save(tx);
    }

    private BigDecimal balanceOf(Wallet wallet, Bucket bucket) {
        return switch (bucket) {
            case PENDING -> wallet.getPendingBalance();
            case AVAILABLE -> wallet.getAvailableBalance();
            case WITHDRAWN -> wallet.getWithdrawnBalance();
        };
    }

    private void setBalance(Wallet wallet, Bucket bucket, BigDecimal value) {
        switch (bucket) {
            case PENDING -> wallet.setPendingBalance(value);
            case AVAILABLE -> wallet.setAvailableBalance(value);
            case WITHDRAWN -> wallet.setWithdrawnBalance(value);
        }
    }

    /** 26 chars, fits {@code VARCHAR(50)} and stays under Paystack's own reference limit. */
    private String reference() {
        return "wtx_" + UUID.randomUUID().toString().replace("-", "");
    }
}
