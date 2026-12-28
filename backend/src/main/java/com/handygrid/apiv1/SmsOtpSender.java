package com.handygrid.apiv1;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Sends OTP codes by SMS via the configured provider (app.sms.provider):
 * Hubtel (HUBTEL_CUSTOMER_ID/HUBTEL_API_KEY), Hellio Messaging 
 * (HELLIO_API_KEY/HELLIO_SENDER_ID), Africa's Talking
 * (AT_USERNAME/AT_API_KEY/AT_SENDER_ID) or Twilio
 * (TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER). 
 * When no provider is set the send is skipped loudly (the caller may still log the
 * code in local-dev mode). Delivery failures are logged, never thrown, so an
 * SMS outage cannot break the auth request itself.
 */
@Component
public class SmsOtpSender {

    private static final Logger log = LoggerFactory.getLogger(SmsOtpSender.class);

    private final RestClient restClient;
    private final String provider;
    private final String atUsername;
    private final String atApiKey;
    private final String atSenderId;
    private final String twilioAccountSid;
    private final String twilioAuthToken;
    private final String twilioFromNumber;
    private final String hellioApiKey;
    private final String hellioSenderId;
    private final String hubtelCustomerId;
    private final String hubtelApiKey;
    private final String hubtelSenderId;
    private final String hubtelBaseUrl;

    @Autowired
    public SmsOtpSender(
            RestClient.Builder restClientBuilder,
            @Value("${app.sms.provider:}") String provider,
            @Value("${app.sms.africastalking.username:sandbox}") String atUsername,
            @Value("${app.sms.africastalking.api-key:}") String atApiKey,
            @Value("${app.sms.africastalking.sender-id:}") String atSenderId,
            @Value("${app.sms.twilio.account-sid:}") String twilioAccountSid,
            @Value("${app.sms.twilio.auth-token:}") String twilioAuthToken,
            @Value("${app.sms.twilio.from-number:}") String twilioFromNumber,
            @Value("${app.sms.hellio.api-key:}") String hellioApiKey,
            @Value("${app.sms.hellio.sender-id:Hellio}") String hellioSenderId,
            @Value("${app.sms.hubtel.customer-id:}") String hubtelCustomerId,
            @Value("${app.sms.hubtel.api-key:}") String hubtelApiKey,
            @Value("${app.sms.hubtel.sender-id:Hubtel}") String hubtelSenderId,
            @Value("${app.sms.hubtel.base-url:http://api.hubtel.com}") String hubtelBaseUrl) {
        this(restClientBuilder.build(), provider, atUsername, atApiKey, atSenderId,
                twilioAccountSid, twilioAuthToken, twilioFromNumber, hellioApiKey, hellioSenderId,
                hubtelCustomerId, hubtelApiKey, hubtelSenderId, hubtelBaseUrl);
    }

    SmsOtpSender(
            RestClient restClient,
            String provider,
            String atUsername,
            String atApiKey,
            String atSenderId,
            String twilioAccountSid,
            String twilioAuthToken,
            String twilioFromNumber,
            String hellioApiKey,
            String hellioSenderId,
            String hubtelCustomerId,
            String hubtelApiKey,
            String hubtelSenderId,
            String hubtelBaseUrl) {
        this.restClient = restClient;
        this.provider = provider == null ? "" : provider.trim().toLowerCase();
        this.atUsername = StringUtils.hasText(atUsername) ? atUsername : "sandbox";
        this.atApiKey = atApiKey;
        this.atSenderId = atSenderId;
        this.twilioAccountSid = twilioAccountSid;
        this.twilioAuthToken = twilioAuthToken;
        this.twilioFromNumber = twilioFromNumber;
        this.hellioApiKey = hellioApiKey;
        this.hellioSenderId = StringUtils.hasText(hellioSenderId) ? hellioSenderId : "Hellio";
        this.hubtelCustomerId = hubtelCustomerId;
        this.hubtelApiKey = hubtelApiKey;
        this.hubtelSenderId = StringUtils.hasText(hubtelSenderId) ? hubtelSenderId : "Hubtel";
        this.hubtelBaseUrl = StringUtils.hasText(hubtelBaseUrl) ? hubtelBaseUrl : "http://api.hubtel.com";
    }

    public boolean isConfigured() {
        return switch (provider) {
            case "hubtel" -> StringUtils.hasText(hubtelCustomerId)
                    && StringUtils.hasText(hubtelApiKey);
            case "africastalking" -> StringUtils.hasText(atApiKey);
            case "twilio" -> StringUtils.hasText(twilioAccountSid)
                    && StringUtils.hasText(twilioAuthToken)
                    && StringUtils.hasText(twilioFromNumber);
            case "hellio" -> StringUtils.hasText(hellioApiKey);
            default -> false;
        };
    }

    public boolean send(String toE164, String message) {
        try {
            if ("hubtel".equals(provider)) {
                return sendHubtel(toE164, message);
            }
            if ("africastalking".equals(provider)) {
                return sendAfricasTalking(toE164, message);
            }
            if ("twilio".equals(provider)) {
                return sendTwilio(toE164, message);
            }
            if ("hellio".equals(provider)) {
                return sendHellio(toE164, message);
            }
            log.warn("SMS provider is not configured (SMS_PROVIDER='{}'); SMS to {} was not sent",
                    provider, toE164);
            return false;
        } catch (Exception ex) {
            log.error("Failed to send SMS to {}: {}", toE164, ex.getMessage());
            return false;
        }
    }

    private boolean sendHubtel(String to, String message) {
        if (!StringUtils.hasText(hubtelCustomerId)) {
            log.warn("Hubtel Customer ID is not set (HUBTEL_CUSTOMER_ID); SMS to {} was not sent", to);
            return false;
        }
        if (!StringUtils.hasText(hubtelApiKey)) {
            log.warn("Hubtel API key is not set (HUBTEL_API_KEY); SMS to {} was not sent", to);
            return false;
        }
        
        try {
            // Hubtel accepts form fields on POST /sms/send. Form encoding
            // handles spaces and the leading '+' in E.164 numbers
            // unambiguously (a literal '+' in a GET query decodes to space).
            String auth = hubtelCustomerId + ":" + hubtelApiKey;
            String encodedAuth = java.util.Base64.getEncoder().encodeToString(auth.getBytes());
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("mesmid", "handygrid_otp");
            form.add("from", hubtelSenderId);
            form.add("to", to);
            form.add("text", message);

            ResponseEntity<String> response = restClient.post()
                    .uri(hubtelBaseUrl + "/sms/send")
                    .header("Authorization", "Basic " + encodedAuth)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .exchange((req, res) -> {
                        byte[] bytes = res.getBody() == null ? new byte[0] : res.getBody().readAllBytes();
                        return ResponseEntity.status(res.getStatusCode())
                                .contentType(res.getHeaders().getContentType())
                                .body(new String(bytes, java.nio.charset.StandardCharsets.UTF_8));
                    });

            return logHubtelOutcome("SMS", to, response);
        } catch (Exception ex) {
            log.error("Failed to send Hubtel SMS to {}: {}", to, ex.getMessage());
            return false;
        }
    }

    private static String hostOf(String baseUrl) {
        try {
            java.net.URI parsed = java.net.URI.create(baseUrl);
            String host = parsed.getHost();
            int port = parsed.getPort();
            if (host != null && port > 0) {
                return host + ":" + port;
            }
            return host != null ? host : baseUrl;
        } catch (Exception ex) {
            return baseUrl;
        }
    }

    private boolean logHubtelOutcome(String channel, String to, ResponseEntity<String> response) {
        String snippet = response.getBody() == null
                ? ""
                : response.getBody().substring(0, Math.min(300, response.getBody().length()));
        if (response.getStatusCode().is2xxSuccessful()) {
            log.info("Hubtel {} to {} -> HTTP {} {}", channel, to, response.getStatusCode().value(), snippet);
            return true;
        }
        log.error("Hubtel {} to {} rejected -> HTTP {} {} (check credentials and balance)",
                channel, to, response.getStatusCode().value(), snippet);
        return false;
    }

    private boolean sendAfricasTalking(String to, String message) {
        if (!StringUtils.hasText(atApiKey)) {
            log.warn("Africa's Talking API key is not set (AT_API_KEY); SMS to {} was not sent", to);
            return false;
        }
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("username", atUsername);
        form.add("to", to);
        form.add("message", message);
        if (StringUtils.hasText(atSenderId)) {
            form.add("from", atSenderId);
        }
        ResponseEntity<String> response = restClient.post()
                .uri("https://api.africastalking.com/version1/messaging")
                .header("apiKey", atApiKey)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .toEntity(String.class);
        log.info("Africa's Talking SMS to {} -> HTTP {}", to, response.getStatusCode().value());
        return response.getStatusCode().is2xxSuccessful();
    }

    private boolean sendHellio(String to, String message) {
        if (!StringUtils.hasText(hellioApiKey)) {
            log.warn("Hellio API key is not set (HELLIO_API_KEY); SMS to {} was not sent", to);
            return false;
        }
        // Hellio Messaging API: POST /v1/sms/send, Bearer auth, JSON body;
        // success is 202 Accepted with {data:{reference,status:"queued",...}}.
        var body = java.util.Map.of(
                "sender", hellioSenderId,
                "recipients", java.util.List.of(to),
                "message", message);
        ResponseEntity<String> response = exchangeForBody(
                "https://api.helliomessaging.com/v1/sms/send", body);
        return logHellioOutcome("SMS", to, response);
    }

    /**
     * Voice-call OTP via Hellio Voice (POST /v1/voice/send, text-to-speech).
     * Needs no registered SMS sender ID — Hellio places the call — which makes it
     * the workaround while an alphanumeric SMS sender ID is approval-pending.
     * Recipients are sent without the leading '+' per Hellio's voice docs.
     */
    public boolean sendVoice(String toE164, String text) {
        if (!"hellio".equals(provider)) {
            log.warn("Voice OTP needs SMS_PROVIDER=hellio (currently '{}'); voice call to {} was not placed",
                    provider, toE164);
            return false;
        }
        if (!StringUtils.hasText(hellioApiKey)) {
            log.warn("Hellio API key is not set (HELLIO_API_KEY); voice call to {} was not placed", toE164);
            return false;
        }
        String digits = toE164 != null && toE164.startsWith("+") ? toE164.substring(1) : toE164;
        var body = java.util.Map.of(
                "recipients", java.util.List.of(digits),
                "text", text,
                "voice", "nova");
        try {
            ResponseEntity<String> response = exchangeForBody(
                    "https://api.helliomessaging.com/v1/voice/send", body);
            return logHellioOutcome("Voice", toE164, response);
        } catch (RestClientException ex) {
            log.error("Failed to place Hellio voice call to {}: {}", toE164, ex.getMessage());
            return false;
        }
    }

    private boolean logHellioOutcome(String channel, String to, ResponseEntity<String> response) {
        String snippet = response.getBody() == null
                ? ""
                : response.getBody().substring(0, Math.min(300, response.getBody().length()));
        if (response.getStatusCode().is2xxSuccessful()) {
            log.info("Hellio {} to {} -> HTTP {} {}", channel, to, response.getStatusCode().value(), snippet);
            return true;
        }
        log.error("Hellio {} to {} rejected -> HTTP {} {} (check sender ID approval/balance/key)",
                channel, to, response.getStatusCode().value(), snippet);
        return false;
    }

    /** POSTs JSON with Bearer auth and returns status+body without throwing on error statuses. */
    private ResponseEntity<String> exchangeForBody(String uri, Object body) {
        return restClient.post()
                .uri(uri)
                .header("Authorization", "Bearer " + hellioApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .exchange((req, res) -> {
                    byte[] bytes = res.getBody() == null ? new byte[0] : res.getBody().readAllBytes();
                    return ResponseEntity.status(res.getStatusCode())
                            .contentType(res.getHeaders().getContentType())
                            .body(new String(bytes, java.nio.charset.StandardCharsets.UTF_8));
                });
    }

    private boolean sendTwilio(String to, String message) {
        if (!isConfigured()) {
            log.warn("Twilio is not fully configured (TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER); SMS to {} was not sent", to);
            return false;
        }
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("From", twilioFromNumber);
        form.add("To", to);
        form.add("Body", message);
        ResponseEntity<String> response = restClient.post()
                .uri("https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json", twilioAccountSid)
                .headers(headers -> headers.setBasicAuth(twilioAccountSid, twilioAuthToken))
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .toEntity(String.class);
        log.info("Twilio SMS to {} -> HTTP {}", to, response.getStatusCode().value());
        return response.getStatusCode().is2xxSuccessful();
    }
}