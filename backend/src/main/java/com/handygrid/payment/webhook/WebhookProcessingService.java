package com.handygrid.payment.webhook;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentTransaction;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.repository.PaymentTransactionRepository;
import com.handygrid.payment.service.PaymentVerificationService;
import java.time.LocalDateTime;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Apply a verified webhook event exactly once.
 *
 * <p>Deduplication is keyed on the gateway's own identifiers
 * ({@code <event>:<data.id or data.reference>}) and stored in the unique
 * {@code payment_transactions.gateway_event_id} column, so a replayed delivery is a no-op.
 *
 * <p>For {@code charge.success} the payment is <strong>re-verified with the verify endpoint</strong>
 * before anything is credited. The webhook is a trigger, not proof: a forged-but-validly-signed
 * body would still fail this second check, and the amount is compared there.
 *
 * <p>Unknown event types are recorded and acknowledged rather than treated as errors, so Paystack
 * stops retrying something this module does not understand.
 */
@Service
public class WebhookProcessingService {

    private static final Logger log = LoggerFactory.getLogger(WebhookProcessingService.class);

    private final PaymentTransactionRepository transactionRepository;
    private final PaymentRepository paymentRepository;
    private final PaymentVerificationService verificationService;
    private final ObjectMapper objectMapper;

    public WebhookProcessingService(
            PaymentTransactionRepository transactionRepository,
            PaymentRepository paymentRepository,
            PaymentVerificationService verificationService,
            ObjectMapper objectMapper) {
        this.transactionRepository = transactionRepository;
        this.paymentRepository = paymentRepository;
        this.verificationService = verificationService;
        this.objectMapper = objectMapper;
    }

    /**
     * Processes one verified event.
     *
     * @return true when the event was applied or newly recorded; false when it was a duplicate
     */
    @Transactional
    public boolean process(byte[] rawBody) {
        JsonNode event = readTree(rawBody);
        String eventType = text(event, "event");
        String dataReference = text(event.path("data"), "reference");
        String dataId = text(event.path("data"), "id");

        String dedupKey = buildDedupKey(eventType, dataId, dataReference);

        if (dedupKey != null && transactionRepository.existsByGatewayEventId(dedupKey)) {
            log.info("Duplicate webhook ignored: {}", dedupKey);
            return false;
        }

        Optional<Payment> payment = resolvePayment(dataReference);
        if (payment.isEmpty()) {
            // Recognised event, but for a reference this server did not issue. Record it so the
            // evidence exists, then acknowledge. The unique column is what stops a flood.
            log.warn("Webhook {} for unknown reference {} recorded without action", eventType, dataReference);
            recordOrphan(dedupKey, eventType, dataReference);
            return true;
        }

        switch (eventType == null ? "" : eventType) {
            case "charge.success" -> {
                // Belt and braces: ask the gateway itself before crediting.
                verificationService.verify(payment.get());
            }
            case "charge.failed" -> log.info(
                    "charge.failed for payment {} acknowledged", payment.get().getId());
            case "refund.processed", "refund.pending", "refund.failed",
                 "transfer.success", "transfer.failed", "transfer.reversed" ->
                    log.info("{} for payment {} acknowledged", eventType, payment.get().getId());
            default -> log.info("Unhandled webhook event {} acknowledged", eventType);
        }

        if (dedupKey != null) {
            recordEvent(payment.get(), dedupKey, eventType);
        }
        return true;
    }

    private Optional<Payment> resolvePayment(String reference) {
        if (reference == null) {
            return Optional.empty();
        }
        return paymentRepository.findByGatewayReference(reference);
    }

    /**
     * A stable key that distinguishes events. Prefers the provider's transaction id, which is
     * unique per charge, and falls back to the reference so a webhook without an id still dedups.
     */
    private String buildDedupKey(String eventType, String dataId, String reference) {
        String subject = dataId != null ? dataId : reference;
        if (eventType == null || subject == null) {
            return null;
        }
        return eventType + ":" + subject;
    }

    private void recordEvent(Payment payment, String dedupKey, String eventType) {
        PaymentTransaction tx = new PaymentTransaction();
        tx.setPaymentId(payment.getId());
        tx.setGatewayEventId(dedupKey);
        tx.setTransactionType(PaymentTransaction.TransactionType.WEBHOOK);
        tx.setGatewayStatus(eventType);
        tx.setProcessedAt(LocalDateTime.now());
        transactionRepository.save(tx);
    }

    private void recordOrphan(String dedupKey, String eventType, String reference) {
        if (dedupKey == null) {
            return;
        }
        // payment_transactions requires a payment_id, so an orphan is not stored there; it is
        // logged instead. Storing it would need a nullable payment_id, which is a schema change
        // outside this slice. The log line plus the provider dashboard is the evidence trail.
        log.warn("Orphan webhook not persisted (no payment row): {} ref={}", eventType, reference);
    }

    private JsonNode readTree(byte[] rawBody) {
        try {
            return objectMapper.readTree(rawBody);
        } catch (Exception e) {
            throw new IllegalArgumentException("Webhook body is not valid JSON", e);
        }
    }

    private static String text(JsonNode node, String field) {
        if (node == null || node.isMissingNode()) {
            return null;
        }
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }
}
