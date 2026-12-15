package com.handygrid.payment.webhook;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Prove webhook signature handling for both Paystack schemes.
 *
 * <p>Each test computes the signature the way an attacker or a legitimate provider would, so the
 * verifier is checked against real cryptography rather than a stubbed boolean.
 */
class WebhookSignatureVerifierTest {

    private static final String WEBHOOK_SECRET = "whsec_test_secret";
    private static final String LEGACY_SECRET = "sk_test_legacy";
    private static final long NOW = 1_760_270_400L; // fixed clock
    private static final String BODY_JSON = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"hg_abc\"}}";

    private MockEnvironment environment;
    private WebhookSignatureVerifier verifier;
    private byte[] body;

    @BeforeEach
    void setUp() {
        environment = new MockEnvironment()
                .withProperty("app.integrations.paystack.webhook-secret", WEBHOOK_SECRET)
                .withProperty("app.integrations.paystack.legacy-webhook-secret", LEGACY_SECRET);
        Clock fixed = Clock.fixed(Instant.ofEpochSecond(NOW), ZoneOffset.UTC);
        verifier = new WebhookSignatureVerifier(environment, fixed);
        body = BODY_JSON.getBytes(StandardCharsets.UTF_8);
    }

    private static String hmacHex(byte[] payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(payload));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** Builds {@code t=<ts>,v1=<keyid>:<sig>} for the current scheme. */
    private String currentHeader(long timestamp, String signatureHex) {
        return "t=" + timestamp + ",v1=whk_test:" + signatureHex;
    }

    @Test
    void acceptsAValidCurrentSignature() {
        byte[] signed = (NOW + ".").getBytes(StandardCharsets.UTF_8);
        byte[] payload = new byte[signed.length + body.length];
        System.arraycopy(signed, 0, payload, 0, signed.length);
        System.arraycopy(body, 0, payload, signed.length, body.length);

        String sig = hmacHex(payload, WEBHOOK_SECRET);
        var result = verifier.verify(body, currentHeader(NOW, sig), null);

        assertThat(result.valid()).isTrue();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.VALID_CURRENT);
    }

    @Test
    void rejectsATamperedBody() {
        byte[] signed = (NOW + ".").getBytes(StandardCharsets.UTF_8);
        byte[] payload = concat(signed, body);
        String sig = hmacHex(payload, WEBHOOK_SECRET);

        byte[] tampered = BODY_JSON.replace("hg_abc", "hg_xyz").getBytes(StandardCharsets.UTF_8);
        var result = verifier.verify(tampered, currentHeader(NOW, sig), null);

        assertThat(result.valid()).isFalse();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.BAD_SIGNATURE);
    }

    @Test
    void rejectsAStaleTimestampOlder() {
        long stale = NOW - WebhookSignatureVerifier.TOLERANCE.toSeconds() - 1;
        byte[] payload = concat((stale + ".").getBytes(StandardCharsets.UTF_8), body);
        String sig = hmacHex(payload, WEBHOOK_SECRET);

        var result = verifier.verify(body, currentHeader(stale, sig), null);

        assertThat(result.valid()).isFalse();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.STALE_TIMESTAMP);
    }

    @Test
    void rejectsATimestampFromTheFuture() {
        long future = NOW + WebhookSignatureVerifier.TOLERANCE.toSeconds() + 1;
        byte[] payload = concat((future + ".").getBytes(StandardCharsets.UTF_8), body);
        String sig = hmacHex(payload, WEBHOOK_SECRET);

        var result = verifier.verify(body, currentHeader(future, sig), null);

        assertThat(result.valid()).isFalse();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.STALE_TIMESTAMP);
    }

    @Test
    void acceptsATimestampExactlyAtTheToleranceBoundary() {
        long edge = NOW - WebhookSignatureVerifier.TOLERANCE.toSeconds();
        byte[] payload = concat((edge + ".").getBytes(StandardCharsets.UTF_8), body);
        String sig = hmacHex(payload, WEBHOOK_SECRET);

        assertThat(verifier.verify(body, currentHeader(edge, sig), null).valid()).isTrue();
    }

    @Test
    void acceptsEitherSignatureDuringKeyRotation() {
        byte[] payload = concat((NOW + ".").getBytes(StandardCharsets.UTF_8), body);
        String good = hmacHex(payload, WEBHOOK_SECRET);
        String junk = "00".repeat(64);
        String header = "t=" + NOW + ",v1=whk_old:" + junk + ",v1=whk_new:" + good;

        var result = verifier.verify(body, header, null);

        assertThat(result.valid()).isTrue();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.VALID_CURRENT);
    }

    @Test
    void rejectsAMalformedHeader() {
        assertThat(verifier.verify(body, "not-a-signature", null).outcome())
                .isEqualTo(WebhookSignatureVerifier.Outcome.UNKNOWN_SCHEME);
        assertThat(verifier.verify(body, "v1=abc", null).outcome())
                .isEqualTo(WebhookSignatureVerifier.Outcome.UNKNOWN_SCHEME);
    }

    @Test
    void acceptsAValidLegacySignature() {
        String sig = hmacHex(body, LEGACY_SECRET);
        var result = verifier.verify(body, null, sig);

        assertThat(result.valid()).isTrue();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.VALID_LEGACY);
    }

    @Test
    void rejectsAnInvalidLegacySignature() {
        var result = verifier.verify(body, null, "00".repeat(64));
        assertThat(result.valid()).isFalse();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.BAD_SIGNATURE);
    }

    @Test
    void rejectsWhenNoSignatureIsPresent() {
        assertThat(verifier.verify(body, null, null).outcome())
                .isEqualTo(WebhookSignatureVerifier.Outcome.MISSING_HEADERS);
    }

    @Test
    void prefersTheCurrentSchemeWhenBothArePresent() {
        byte[] payload = concat((NOW + ".").getBytes(StandardCharsets.UTF_8), body);
        String current = hmacHex(payload, WEBHOOK_SECRET);
        // A junk legacy value must not matter when the current header verifies.
        var result = verifier.verify(body, currentHeader(NOW, current), "junk");

        assertThat(result.valid()).isTrue();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.VALID_CURRENT);
    }

    @Test
    void rejectsWhenTheSecretIsNotConfigured() {
        MockEnvironment empty = new MockEnvironment();
        WebhookSignatureVerifier noSecret = new WebhookSignatureVerifier(
                empty, Clock.fixed(Instant.ofEpochSecond(NOW), ZoneOffset.UTC));

        var result = noSecret.verify(body, currentHeader(NOW, "00".repeat(64)), null);

        assertThat(result.valid()).isFalse();
        assertThat(result.outcome()).isEqualTo(WebhookSignatureVerifier.Outcome.NO_SECRET_CONFIGURED);
    }

    private static byte[] concat(byte[] a, byte[] b) {
        byte[] out = new byte[a.length + b.length];
        System.arraycopy(a, 0, out, 0, a.length);
        System.arraycopy(b, 0, out, a.length, b.length);
        return out;
    }
}
