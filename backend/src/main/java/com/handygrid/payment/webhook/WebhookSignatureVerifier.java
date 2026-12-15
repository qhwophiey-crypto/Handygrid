package com.handygrid.payment.webhook;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Verify a Paystack webhook signature against both schemes the provider currently sends.
 *
 * <p><strong>Current scheme.</strong> Paystack sends {@code Paystack-Signature} of the form
 * {@code t=<unix>,v1=<key-id>:<hex-hmac-sha512>}. The signed message is {@code t + "." + rawBody};
 * the HMAC key is the webhook signing secret ({@code whsec_...}); and an event whose timestamp is
 * more than 300 seconds from the server clock is rejected.
 *
 * <p><strong>Legacy scheme.</strong> {@code x-paystack-signature} is an HMAC-SHA512 of the raw body
 * with no timestamp. Paystack still emits it alongside the new header, so it is accepted as a
 * fallback while documenting that it carries no replay protection of its own.
 *
 * <p>Both comparisons use {@link MessageDigest#isEqual}, which is constant time, so a signature
 * cannot be discovered by measuring how long verification takes.
 *
 * <p>The body must be the <em>raw request bytes</em>. Re-serialising JSON changes whitespace and
 * breaks the signature, so the controller hands this class bytes, never a parsed object.
 */
@Component
public class WebhookSignatureVerifier {

    /** Reject a timestamped signature outside this window. */
    static final Duration TOLERANCE = Duration.ofSeconds(300);

    private static final String HMAC_ALGORITHM = "HmacSHA512";

    private final String webhookSecret;
    private final String legacySecret;
    private final Clock clock;

    public WebhookSignatureVerifier(
            org.springframework.core.env.Environment environment,
            Clock clock) {
        this.webhookSecret = environment.getProperty("app.integrations.paystack.webhook-secret", "");
        this.legacySecret = environment.getProperty(
                "app.integrations.paystack.legacy-webhook-secret", "");
        this.clock = clock;
    }

    /**
     * Why a verification failed, for logging. The body and any secret are never included.
     */
    public enum Outcome {
        VALID_CURRENT,
        VALID_LEGACY,
        MISSING_HEADERS,
        UNKNOWN_SCHEME,
        STALE_TIMESTAMP,
        BAD_SIGNATURE,
        NO_SECRET_CONFIGURED
    }

    public record Result(Outcome outcome, boolean valid) {
        static Result of(Outcome outcome, boolean valid) {
            return new Result(outcome, valid);
        }
    }

    /**
     * Verifies a request.
     *
     * @param rawBody           the exact request bytes, before any parsing
     * @param currentHeader     value of {@code Paystack-Signature}, may be null
     * @param legacyHeader      value of {@code x-paystack-signature}, may be null
     */
    public Result verify(byte[] rawBody, String currentHeader, String legacyHeader) {
        if (hasText(currentHeader)) {
            return verifyCurrent(rawBody, currentHeader);
        }
        if (hasText(legacyHeader)) {
            return verifyLegacy(rawBody, legacyHeader);
        }
        return Result.of(Outcome.MISSING_HEADERS, false);
    }

    private Result verifyCurrent(byte[] rawBody, String header) {
        if (!hasText(webhookSecret)) {
            return Result.of(Outcome.NO_SECRET_CONFIGURED, false);
        }

        Optional<ParsedSignature> parsed = parseSignatureHeader(header);
        if (parsed.isEmpty()) {
            return Result.of(Outcome.UNKNOWN_SCHEME, false);
        }
        ParsedSignature signature = parsed.get();

        long skew = Math.abs(clock.instant().getEpochSecond() - signature.timestamp());
        if (skew > TOLERANCE.toSeconds()) {
            return Result.of(Outcome.STALE_TIMESTAMP, false);
        }

        // Signed message is "t.<raw body>". Only v1 entries are meaningful; during key rotation
        // Paystack sends two, and either matching is acceptable.
        byte[] signedMessage = (signature.timestamp() + ".")
                .getBytes(StandardCharsets.UTF_8);
        byte[] payload = concat(signedMessage, rawBody);
        byte[] expected = hmac(payload, webhookSecret);

        for (String candidate : signature.signatures()) {
            if (constantTimeEquals(expected, candidate)) {
                return Result.of(Outcome.VALID_CURRENT, true);
            }
        }
        return Result.of(Outcome.BAD_SIGNATURE, false);
    }

    private Result verifyLegacy(byte[] rawBody, String header) {
        String secret = hasText(legacySecret) ? legacySecret : webhookSecret;
        if (!hasText(secret)) {
            return Result.of(Outcome.NO_SECRET_CONFIGURED, false);
        }
        byte[] expected = hmac(rawBody, secret);
        return constantTimeEquals(expected, header)
                ? Result.of(Outcome.VALID_LEGACY, true)
                : Result.of(Outcome.BAD_SIGNATURE, false);
    }

    /** {@code t=1760270400,v1=whk_abc:9d1b...,v1=whk_def:1a2b...} */
    private Optional<ParsedSignature> parseSignatureHeader(String header) {
        Long timestamp = null;
        java.util.List<String> signatures = new java.util.ArrayList<>();

        for (String part : header.split(",")) {
            String trimmed = part.trim();
            int eq = trimmed.indexOf('=');
            if (eq <= 0) {
                continue;
            }
            String key = trimmed.substring(0, eq).trim();
            String value = trimmed.substring(eq + 1).trim();
            if ("t".equals(key)) {
                try {
                    timestamp = Long.parseLong(value);
                } catch (NumberFormatException e) {
                    return Optional.empty();
                }
            } else if ("v1".equals(key)) {
                // "key-id:hex"; the hex after the last colon is what is compared.
                int colon = value.lastIndexOf(':');
                signatures.add(colon >= 0 ? value.substring(colon + 1) : value);
            }
        }

        if (timestamp == null || signatures.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(new ParsedSignature(timestamp, signatures));
    }

    /** True when a hex digest equals one of the reported signatures, in constant time. */
    private boolean constantTimeEquals(byte[] expectedDigest, String candidateHex) {
        if (candidateHex == null || candidateHex.isBlank()) {
            return false;
        }
        byte[] candidate;
        try {
            candidate = HexFormat.of().parseHex(candidateHex.trim());
        } catch (IllegalArgumentException e) {
            return false;
        }
        return MessageDigest.isEqual(expectedDigest, candidate);
    }

    private byte[] hmac(byte[] payload, String secret) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM));
            return mac.doFinal(payload);
        } catch (Exception e) {
            // A misconfigured JCE would be a deployment fault, not a request fault.
            throw new IllegalStateException("Unable to compute webhook HMAC", e);
        }
    }

    private static byte[] concat(byte[] first, byte[] second) {
        byte[] out = new byte[first.length + second.length];
        System.arraycopy(first, 0, out, 0, first.length);
        System.arraycopy(second, 0, out, first.length, second.length);
        return out;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private record ParsedSignature(long timestamp, java.util.List<String> signatures) {
    }
}
