package com.handygrid.payment.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializeCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.InitializedPayment;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundCommand;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundResult;
import com.handygrid.payment.gateway.PaymentGatewayTypes.RefundStatus;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedPayment;
import com.handygrid.payment.gateway.PaymentGatewayTypes.VerifiedStatus;
import com.handygrid.payment.money.Money;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.Currency;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The Paystack implementation of {@link PaymentGateway}.
 *
 * <p>Design rules this adapter follows, each for a reason:
 *
 * <ul>
 *   <li><strong>Amounts are converted to pesewas here and only here.</strong> The domain deals in
 *       {@link Money}; the wire needs an integer in the currency's minor unit. The conversion uses
 *       {@code Money.toMinorUnits()}, which refuses a non-whole amount instead of rounding it.</li>
 *   <li><strong>No retry on {@link #refund} or on anything that creates a movement of money.</strong>
 *       A retried refund is a second refund. A failure is surfaced so a human decides.</li>
 *   <li><strong>A verify is the only call safe to repeat freely</strong>, because reading a charge
 *       changes nothing.</li>
 *   <li><strong>Secrets never reach a log.</strong> The bearer key is added to the request, never
 *       printed; error messages carry status codes and Paystack's message, not the request.</li>
 * </ul>
 *
 * <p>Activated in every profile except the ones served by
 * {@code FakePaymentGateway} ({@code test}, {@code local}, {@code fake-gateway}).
 */
@Component
@Profile("!test & !local & !fake-gateway")
public class PaystackPaymentGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(PaystackPaymentGateway.class);

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String secretKey;

    public PaystackPaymentGateway(
            org.springframework.core.env.Environment environment,
            ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.secretKey = environment.getProperty("app.integrations.paystack.secret-key", "");

        String baseUrl = environment.getProperty(
                "app.integrations.paystack.base-url", "https://api.paystack.co");
        Duration connect = Duration.ofMillis(environment.getProperty(
                "app.payments.gateway.connect-timeout-ms", Long.class, 5000L));
        Duration read = Duration.ofMillis(environment.getProperty(
                "app.payments.gateway.read-timeout-ms", Long.class, 15000L));

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout((int) connect.toMillis());
        factory.setReadTimeout((int) read.toMillis());

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    @Override
    public InitializedPayment initialize(InitializeCommand command) {
        Map<String, Object> payload = Map.of(
                "amount", command.amount().toMinorUnits(),
                "email", command.email(),
                "reference", command.reference(),
                "currency", command.amount().currency().getCurrencyCode(),
                "callback_url", command.callbackUrl() == null ? "" : command.callbackUrl(),
                "metadata", Map.of(
                        "bookingId", command.bookingId(),
                        "paymentId", command.paymentId()));

        JsonNode response = post("/transaction/initialize", payload, "initialize");
        JsonNode data = response.path("data");
        return new InitializedPayment(
                data.path("reference").asText(command.reference()),
                data.path("authorization_url").asText(null),
                data.path("access_code").asText(null));
    }

    @Override
    public VerifiedPayment verify(String reference) {
        JsonNode response = get("/transaction/verify/" + reference, "verify");
        JsonNode data = response.path("data");

        String gatewayReference = data.path("reference").asText(reference);
        String status = data.path("status").asText("");
        long minorUnits = data.path("amount").asLong(0);
        String currencyCode = data.path("currency").asText("GHS");

        Money amount = Money.fromMinorUnits(minorUnits, Currency.getInstance(currencyCode));
        VerifiedStatus normalized = switch (status) {
            case "success" -> VerifiedStatus.SUCCESS;
            case "failed", "reversed" -> VerifiedStatus.FAILED;
            case "abandoned" -> VerifiedStatus.ABANDONED;
            case "pending", "ongoing", "processing", "queued" -> VerifiedStatus.PENDING;
            default -> VerifiedStatus.UNKNOWN;
        };

        Long paidAt = data.path("paid_at").isMissingNode() || data.path("paid_at").isNull()
                ? null
                : parseEpoch(data.path("paid_at").asText());

        return new VerifiedPayment(
                gatewayReference, normalized, amount, paidAt, data.path("gateway_response").asText(""));
    }

    @Override
    public RefundResult refund(RefundCommand command) {
        // Note: intentionally no retry. A second refund would be a second movement of money.
        java.util.LinkedHashMap<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("transaction", command.gatewayReference());
        if (command.amount() != null) {
            payload.put("amount", command.amount().toMinorUnits());
        }
        if (command.reason() != null) {
            payload.put("merchant_note", command.reason());
        }

        JsonNode response = post("/refund", payload, "refund");
        JsonNode data = response.path("data");
        String status = data.path("status").asText("");

        RefundStatus normalized = switch (status) {
            case "processed", "success" -> RefundStatus.COMPLETED;
            case "processing" -> RefundStatus.PROCESSING;
            case "pending" -> RefundStatus.PENDING;
            case "failed", "needs-attention" -> RefundStatus.FAILED;
            default -> RefundStatus.UNKNOWN;
        };

        Money amount = command.amount() != null
                ? command.amount()
                : Money.fromMinorUnits(data.path("amount").asLong(0),
                        Currency.getInstance(data.path("currency").asText("GHS")));

        return new RefundResult(command.refundReference(), normalized, amount);
    }

    @Override
    public String name() {
        return "PAYSTACK";
    }

    // ---- HTTP helpers ----

    private JsonNode post(String path, Object payload, String operation) {
        String body;
        try {
            body = objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            throw new GatewayException("Could not serialise the " + operation + " request", e);
        }

        try {
            String response = restClient.post()
                    .uri(path)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + secretKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            return objectMapper.readTree(response);
        } catch (Exception e) {
            // No secret, and ideally no request body, in the message.
            throw new GatewayException("Paystack " + operation + " failed", e);
        }
    }

    private JsonNode get(String path, String operation) {
        try {
            String response = restClient.get()
                    .uri(path)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + secretKey)
                    .retrieve()
                    .body(String.class);
            return objectMapper.readTree(response);
        } catch (Exception e) {
            throw new GatewayException("Paystack " + operation + " failed", e);
        }
    }

    private Long parseEpoch(String iso) {
        try {
            return java.time.Instant.parse(iso).getEpochSecond();
        } catch (Exception e) {
            log.debug("Unparseable paid_at {}; using null", iso);
            return null;
        }
    }
}
