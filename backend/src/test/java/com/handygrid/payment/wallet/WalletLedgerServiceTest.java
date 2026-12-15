package com.handygrid.payment.wallet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.handygrid.payment.entity.Wallet;
import com.handygrid.payment.entity.WalletTransaction;
import com.handygrid.payment.entity.WalletTransaction.Bucket;
import com.handygrid.payment.entity.WalletTransaction.Type;
import com.handygrid.payment.repository.WalletRepository;
import com.handygrid.payment.repository.WalletTransactionRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove the ledger invariants — one row per movement, idempotent repeats, no negative
 * balances.
 */
@ExtendWith(MockitoExtension.class)
class WalletLedgerServiceTest {

    @Mock
    private WalletRepository walletRepository;
    @Mock
    private WalletTransactionRepository transactionRepository;

    private WalletLedgerService ledger;
    private Wallet wallet;

    @BeforeEach
    void setUp() {
        ledger = new WalletLedgerService(walletRepository, transactionRepository);

        wallet = new Wallet();
        wallet.setId(1);
        wallet.setProviderId(10);
        wallet.setCurrency("GHS");
        wallet.setPendingBalance(new BigDecimal("100.00"));
        wallet.setAvailableBalance(new BigDecimal("50.00"));
        wallet.setWithdrawnBalance(BigDecimal.ZERO);

        // Shared fixture: some tests fail before reaching these collaborators (an overdraw throws
        // before a row is saved, a zero amount throws before any lookup), so the stubs are
        // intentionally lenient rather than duplicating them in every test.
        org.mockito.Mockito.lenient()
                .when(walletRepository.findByIdForUpdate(1)).thenReturn(Optional.of(wallet));
        org.mockito.Mockito.lenient()
                .when(walletRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        org.mockito.Mockito.lenient()
                .when(transactionRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        org.mockito.Mockito.lenient()
                .when(transactionRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());
    }

    @Test
    void creditsRaiseTheBucket() {
        var tx = ledger.credit(1, Bucket.PENDING, new BigDecimal("25.00"),
                Type.BOOKING_EARNING, "idem-1", 7, 3, "earning");

        assertThat(wallet.getPendingBalance()).isEqualByComparingTo("125.00");
        assertThat(tx.getDirection()).isEqualTo(WalletTransaction.Direction.CREDIT);
        assertThat(tx.getBalanceBucket()).isEqualTo(Bucket.PENDING);
        assertThat(tx.getAmount()).isEqualByComparingTo("25.00");
    }

    @Test
    void debitsLowerTheBucket() {
        ledger.debit(1, Bucket.AVAILABLE, new BigDecimal("20.00"),
                Type.WITHDRAWAL, "idem-2", null, null, "withdraw");

        assertThat(wallet.getAvailableBalance()).isEqualByComparingTo("30.00");
    }

    @Test
    void refusesToOverdrawAndLeavesTheBalanceUnchanged() {
        assertThatThrownBy(() -> ledger.debit(1, Bucket.AVAILABLE, new BigDecimal("50.01"),
                Type.WITHDRAWAL, "idem-3", null, null, "too much"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("409");

        assertThat(wallet.getAvailableBalance()).isEqualByComparingTo("50.00");
    }

    @Test
    void allowsDebitingExactlyToZero() {
        ledger.debit(1, Bucket.AVAILABLE, new BigDecimal("50.00"),
                Type.WITHDRAWAL, "idem-4", null, null, "all of it");

        assertThat(wallet.getAvailableBalance()).isEqualByComparingTo("0.00");
    }

    @Test
    void aRepeatedIdempotencyKeyIsANoOp() {
        WalletTransaction first = new WalletTransaction();
        when(transactionRepository.findByIdempotencyKey("dup")).thenReturn(Optional.of(first));

        var result = ledger.credit(1, Bucket.PENDING, new BigDecimal("10.00"),
                Type.BOOKING_EARNING, "dup", 1, 1, "repeat");

        assertThat(result).isSameAs(first);
        // Balance untouched: the movement already happened.
        assertThat(wallet.getPendingBalance()).isEqualByComparingTo("100.00");
    }

    @Test
    void rejectsANonPositiveAmount() {
        assertThatThrownBy(() -> ledger.credit(1, Bucket.PENDING, BigDecimal.ZERO,
                Type.ADJUSTMENT, "idem-5", null, null, "zero"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ledger.credit(1, Bucket.PENDING, new BigDecimal("-1.00"),
                Type.ADJUSTMENT, "idem-6", null, null, "negative"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void writesExactlyOneLedgerRowPerMovement() {
        ledger.credit(1, Bucket.PENDING, new BigDecimal("5.00"),
                Type.BOOKING_EARNING, "one", 1, 1, "a");

        var captor = org.mockito.ArgumentCaptor.forClass(WalletTransaction.class);
        org.mockito.Mockito.verify(transactionRepository, org.mockito.Mockito.times(1))
                .save(captor.capture());
        assertThat(captor.getValue().getTransactionReference()).startsWith("wtx_");
    }
}
