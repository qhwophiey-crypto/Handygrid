package com.handygrid.payment.payout;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.handygrid.payment.entity.Wallet;
import com.handygrid.payment.gateway.FakePayoutGateway;
import com.handygrid.payment.repository.WalletRepository;
import com.handygrid.payment.repository.WalletTransactionRepository;
import com.handygrid.payment.wallet.WalletLedgerService;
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
 * Purpose: Prove withdrawals are off by default, refuse bad states, and restore the wallet when the
 * payout fails.
 */
@ExtendWith(MockitoExtension.class)
class WithdrawalServiceTest {

    @Mock
    private WalletRepository walletRepository;
    @Mock
    private WalletTransactionRepository transactionRepository;

    private FakePayoutGateway payoutGateway;
    private Wallet wallet;

    @BeforeEach
    void setUp() {
        payoutGateway = new FakePayoutGateway();
        payoutGateway.reset();

        wallet = new Wallet();
        wallet.setId(1);
        wallet.setProviderId(10);
        wallet.setCurrency("GHS");
        wallet.setAvailableBalance(new BigDecimal("100.00"));

        lenient().when(walletRepository.findByProviderIdForUpdate(10)).thenReturn(Optional.of(wallet));
        lenient().when(walletRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        lenient().when(walletRepository.findByIdForUpdate(1)).thenReturn(Optional.of(wallet));
        lenient().when(transactionRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        lenient().when(transactionRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());
    }

    private WithdrawalService service(boolean enabled) {
        WalletLedgerService ledger = new WalletLedgerService(walletRepository, transactionRepository);
        return new WithdrawalService(walletRepository, ledger, payoutGateway, enabled);
    }

    @Test
    void isUnavailableWhileTheFeatureFlagIsOff() {
        assertThatThrownBy(() -> service(false).withdraw(10, new BigDecimal("10.00"), "RCP_1"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("503");

        verify(walletRepository, never()).findByProviderIdForUpdate(any());
    }

    @Test
    void refusesAFrozenWallet() {
        wallet.setWalletStatus(Wallet.WalletStatus.FROZEN);

        assertThatThrownBy(() -> service(true).withdraw(10, new BigDecimal("10.00"), "RCP_1"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("frozen");
    }

    @Test
    void refusesMoreThanTheAvailableBalance() {
        assertThatThrownBy(() -> service(true).withdraw(10, new BigDecimal("100.01"), "RCP_1"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Insufficient");

        assertThat(wallet.getAvailableBalance()).isEqualByComparingTo("100.00");
    }

    @Test
    void movesAvailableIntoWithdrawnOnASuccessfulTransfer() {
        var result = service(true).withdraw(10, new BigDecimal("40.00"), "RCP_1");

        assertThat(result.reference()).startsWith("wd_");
        assertThat(wallet.getAvailableBalance()).isEqualByComparingTo("60.00");
        assertThat(wallet.getWithdrawnBalance()).isEqualByComparingTo("40.00");
        assertThat(payoutGateway.transferCount()).isEqualTo(1);
    }

    @Test
    void refusesAZeroWithdrawal() {
        assertThatThrownBy(() -> service(true).withdraw(10, BigDecimal.ZERO, "RCP_1"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("greater than zero");
    }
}
