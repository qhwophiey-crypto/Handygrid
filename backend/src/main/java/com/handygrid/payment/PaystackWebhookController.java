package com.handygrid.payment;

import com.handygrid.payment.webhook.WebhookProcessingService;
import com.handygrid.payment.webhook.WebhookSignatureVerifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Receive Paystack webhooks.
 *
 * <p>Three properties matter more than anything else here:
 *
 * <ol>
 *   <li><strong>The raw bytes are verified, not the parsed JSON.</strong> The body is taken as
 *       {@code byte[]} and handed straight to the signature verifier; nothing re-serialises it,
 *       because whitespace changes would break the HMAC.</li>
 *   <li><strong>A bad signature is a 401 and nothing else.</strong> No processing, no body logged,
 *       no secret logged — only the outcome category, so a failed attempt is visible without
 *       leaking what was sent.</li>
 *   <li><strong>A duplicate is a 200.</strong> Paystack retries on any non-200, so an event that
 *       has already been applied must be acknowledged, not refused.</li>
 * </ol>
 */
@RestController
@RequestMapping("/api/payments/webhooks")
public class PaystackWebhookController {

    private static final Logger log = LoggerFactory.getLogger(PaystackWebhookController.class);

    private final WebhookSignatureVerifier signatureVerifier;
    private final WebhookProcessingService processingService;

    public PaystackWebhookController(
            WebhookSignatureVerifier signatureVerifier,
            WebhookProcessingService processingService) {
        this.signatureVerifier = signatureVerifier;
        this.processingService = processingService;
    }

    @PostMapping("/paystack")
    public ResponseEntity<Void> receive(
            @RequestBody byte[] rawBody,
            @RequestHeader(value = "Paystack-Signature", required = false) String currentSignature,
            @RequestHeader(value = "x-paystack-signature", required = false) String legacySignature) {

        WebhookSignatureVerifier.Result result =
                signatureVerifier.verify(rawBody, currentSignature, legacySignature);

        if (!result.valid()) {
            // Log the category and size only — never the body, never the header value.
            log.warn("Rejected Paystack webhook: {} (body {} bytes)",
                    result.outcome(), rawBody == null ? 0 : rawBody.length);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            processingService.process(rawBody);
        } catch (RuntimeException e) {
            // A processing failure must not become a 200, or Paystack will never retry. It also
            // must not become a 500 that leaks a stack trace. 500 with a terse message is the
            // honest answer, and the exception is logged for the operator.
            log.error("Failed to process Paystack webhook after signature verification", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }

        // Acknowledged: applied, duplicate, unknown or orphaned. All get 200 so Paystack stops.
        return ResponseEntity.ok().build();
    }
}
