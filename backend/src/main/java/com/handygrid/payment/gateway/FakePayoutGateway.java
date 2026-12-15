package com.handygrid.payment.gateway;

import com.handygrid.payment.money.Money;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Owner: Member 8 & Member 10
 * Purpose: In-memory payout gateway for tests and local development.
 *
 * <p>Mirrors {@link FakePaymentGateway}: recipients are stored by token, transfers are idempotent
 * per reference, and tests drive outcomes explicitly. It deliberately does <em>not</em> implement
 * the OTP flow; a test that needs it should fail rather than silently pass.
 */
@Component
@Profile({"test", "local", "fake-gateway"})
public class FakePayoutGateway implements PayoutGateway {

    private record Recipient(String token, PayoutTypes.RecipientCommand command) {
    }

    private record Transfer(String reference, TransferStatus status, Money amount) {
    }

    private final AtomicInteger sequence = new AtomicInteger();
    private final Map<String, Recipient> recipients = new ConcurrentHashMap<>();
    private final Map<String, Transfer> transfers = new ConcurrentHashMap<>();

    @Override
    public PayoutTypes.RecipientResult createRecipient(PayoutTypes.RecipientCommand command) {
        String token = "RCP_" + sequence.incrementAndGet();
        recipients.put(token, new Recipient(token, command));
        return new PayoutTypes.RecipientResult(
                token,
                command.displayLabel() == null ? command.accountNumber() : command.displayLabel());
    }

    @Override
    public PayoutTypes.TransferResult createTransfer(PayoutTypes.TransferCommand command) {
        // Idempotent per reference: a repeat returns the existing transfer untouched.
        Transfer existing = transfers.get(command.reference());
        if (existing != null) {
            return new PayoutTypes.TransferResult(existing.reference(), existing.status(), existing.amount());
        }
        Transfer transfer = new Transfer(command.reference(), TransferStatus.PENDING, command.amount());
        transfers.putIfAbsent(command.reference(), transfer);
        return new PayoutTypes.TransferResult(transfer.reference(), transfer.status(), transfer.amount());
    }

    @Override
    public TransferStatus verifyTransfer(String reference) {
        Transfer transfer = transfers.get(reference);
        return transfer == null ? TransferStatus.NOT_FOUND : transfer.status();
    }

    @Override
    public String name() {
        return "FAKE";
    }

    // ---- test controls ----

    public void markTransferSuccessful(String reference) {
        setStatus(reference, TransferStatus.SUCCESS);
    }

    public void markTransferFailed(String reference) {
        setStatus(reference, TransferStatus.FAILED);
    }

    public void markTransferReversed(String reference) {
        setStatus(reference, TransferStatus.REVERSED);
    }

    public boolean hasRecipient(String token) {
        return recipients.containsKey(token);
    }

    public Collection<String> recipientTokens() {
        return List.copyOf(recipients.keySet());
    }

    public int transferCount() {
        return transfers.size();
    }

    public void reset() {
        recipients.clear();
        transfers.clear();
        sequence.set(0);
    }

    private void setStatus(String reference, TransferStatus status) {
        Transfer existing = transfers.get(reference);
        if (existing == null) {
            throw new IllegalArgumentException("no transfer for reference " + reference);
        }
        transfers.put(reference, new Transfer(existing.reference(), status, existing.amount()));
    }
}
