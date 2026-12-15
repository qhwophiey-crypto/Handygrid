package com.handygrid.payment.payout;

import com.handygrid.payment.entity.Wallet;
import com.handygrid.payment.gateway.PayoutGateway;
import com.handygrid.payment.gateway.PayoutTypes;
import com.handygrid.payment.money.Money;
import com.handygrid.payment.repository.WalletRepository;
import com.handygrid.payment.wallet.WalletLedgerService;
import java.math.BigDecimal;
import java.util.Currency;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Send a provider's available balance to their payout destination.
 *
 * <p>Off by default. While {@code app.payments.features.withdrawals-enabled} is false every call
 * returns 503, because the blueprint forbids launching payouts until the settlement model and the
 * legal position are validated.
 *
 * <p>The money rules:
 *
 * <ol>
 *   <li>The amount is reserved from the <strong>available</strong> bucket before the gateway is
 *       called, in one transaction, under the wallet lock.</li>
 *   <li>The transfer reference is stable and unique; if the gateway call fails, the reservation is
 *       reversed and the provider's balance is restored.</li>
 *   <li>A frozen or closed wallet cannot withdraw.</li>
 * </ol>
 */
@Service
public class WithdrawalService {

    private static final Logger log = LoggerFactory.getLogger(WithdrawalService.class);

    private final WalletRepository walletRepository;
    private final WalletLedgerService ledger;
    private final PayoutGateway payoutGateway;
    private final boolean withdrawalsEnabled;

    public WithdrawalService(
            WalletRepository walletRepository,
            WalletLedgerService ledger,
            PayoutGateway payoutGateway,
            @Value("${app.payments.features.withdrawals-enabled:false}") boolean withdrawalsEnabled) {
        this.walletRepository = walletRepository;
        this.ledger = ledger;
        this.payoutGateway = payoutGateway;
        this.withdrawalsEnabled = withdrawalsEnabled;
    }

    /**
     * Withdraws an amount for a provider.
     *
     * @param providerId    the provider, resolved from the JWT by the caller
     * @param amount        the amount to withdraw
     * @param recipientToken the payout destination token
     */
    @Transactional
    public WithdrawalResult withdraw(
            Integer providerId, BigDecimal amount, String recipientToken) {

        if (!withdrawalsEnabled) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Withdrawals are not enabled on this deployment");
        }

        Wallet wallet = walletRepository.findByProviderIdForUpdate(providerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "No wallet for this provider"));

        if (!wallet.isUsable()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This wallet is " + wallet.getWalletStatus().name().toLowerCase()
                            + " and cannot withdraw");
        }

        Money money = new Money(amount, Currency.getInstance(wallet.getCurrency()));
        if (!money.isPositive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Withdrawal amount must be greater than zero");
        }
        if (money.isGreaterThan(
                new Money(wallet.getAvailableBalance(), Currency.getInstance(wallet.getCurrency())))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Insufficient available balance");
        }

        String reference = "wd_" + UUID.randomUUID().toString().replace("-", "");

        // Reserve first: debit available into withdrawn in one transaction. The gateway is called
        // only after the money has moved in the ledger, so a double request cannot both pass the
        // balance check.
        ledger.debit(wallet.getId(), com.handygrid.payment.entity.WalletTransaction.Bucket.AVAILABLE,
                money.amount(), com.handygrid.payment.entity.WalletTransaction.Type.WITHDRAWAL,
                "withdrawal:" + reference, null, null, "withdrawal to provider");
        ledger.credit(wallet.getId(),
                com.handygrid.payment.entity.WalletTransaction.Bucket.WITHDRAWN,
                money.amount(), com.handygrid.payment.entity.WalletTransaction.Type.WITHDRAWAL,
                "withdrawal-held:" + reference, null, null, "withdrawal reserved");

        try {
            PayoutTypes.TransferResult result = payoutGateway.createTransfer(
                    new PayoutTypes.TransferCommand(reference, recipientToken, money, "provider payout"));

            return new WithdrawalResult(reference, result.status().name(),
                    money.amount().toPlainString(), money.currency().getCurrencyCode());

        } catch (RuntimeException e) {
            // The transfer never happened. Put the money back rather than leaving the provider
            // short because our HTTP call failed.
            log.error("Transfer {} failed; reversing the wallet reservation", reference, e);
            reverseReservation(wallet.getId(), money, reference);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "The payout provider could not be reached; no money has moved");
        }
    }

    private void reverseReservation(Integer walletId, Money money, String reference) {
        ledger.credit(walletId, com.handygrid.payment.entity.WalletTransaction.Bucket.AVAILABLE,
                money.amount(),
                com.handygrid.payment.entity.WalletTransaction.Type.WITHDRAWAL_REVERSAL,
                "withdrawal-reversal:" + reference, null, null, "transfer failed");
        ledger.debit(walletId, com.handygrid.payment.entity.WalletTransaction.Bucket.WITHDRAWN,
                money.amount(),
                com.handygrid.payment.entity.WalletTransaction.Type.WITHDRAWAL_REVERSAL,
                "withdrawal-reversal-held:" + reference, null, null, "transfer failed");
    }

    /**
     * The outcome handed back to the provider.
     */
    public record WithdrawalResult(
            String reference,
            String status,
            String amount,
            String currency) {
    }
}
