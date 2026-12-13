package com.handygrid.apiv1;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

/**
 * Sends SMS messages via Hubtel Messaging API (Ghana-focused provider).
 * Hubtel API: POST /sms/send, Basic Auth, JSON body or form data.
 * 
 * API Documentation: https://hubtel.com/developers/sms
 */
@Component
public class HubtelSmsService {

    private static final Logger log = LoggerFactory.getLogger(HubtelSmsService.class);
    private static final String HUBTEL_API_URL = "http://api.hubtel.com/sms/send";

    private final RestClient restClient;
    private final String smsProvider;
    private final String hubtelCustomerId;
    private final String hubtelApiKey;
    private final String hubtelSenderId;
    private final String hubtelBaseurl;

    public HubtelSmsService(
            RestClient.Builder restClientBuilder,
            @Value("${app.sms.provider:}") String smsProvider,
            @Value("${app.sms.hubtel.customer-id:}") String hubtelCustomerId,
            @Value("${app.sms.hubtel.api-key:}") String hubtelApiKey,
            @Value("${app.sms.hubtel.sender-id:}") String hubtelSenderId,
            @Value("${app.sms.hubtel.base-url:http://api.hubtel.com}") String hubtelBaseurl) {
        this.restClient = restClientBuilder.build();
        this.smsProvider = smsProvider == null ? "" : smsProvider.trim().toLowerCase();
        this.hubtelCustomerId = hubtelCustomerId;
        this.hubtelApiKey = hubtelApiKey;
        this.hubtelSenderId = StringUtils.hasText(hubtelSenderId) ? hubtelSenderId : "Hubtel";
        this.hubtelBaseurl = StringUtils.hasText(hubtelBaseurl) ? hubtelBaseurl : "http://api.hubtel.com";
    }

    public boolean isConfigured() {
        return "hubtel".equals(smsProvider) && StringUtils.hasText(hubtelCustomerId) && StringUtils.hasText(hubtelApiKey);
    }

    public boolean send(String toE164, String message) {
        try {
            if (!isConfigured()) {
                log.warn("Hubtel is not configured (SMS_PROVIDER='{}'); SMS to {} was not sent",
                        smsProvider, toE164);
                return false;
            }

            // Hubtel API uses GET/POST with Basic Auth
            // Format: https://api.hubtel.com/sms/send?mesmid=...&from=...&to=...&text=...
            String uri = hubtelBaseurl + "/sms/send?" +
                    "mesmid=handygrid_otp&" +
                    "from=" + hubtelSenderId + "&" +
                    "to=" + toE164 + "&" +
                    "text=" + java.net.URLEncoder.encode(message, java.nio.charset.StandardCharsets.UTF_8);

            ResponseEntity<String> response = restClient.get()
                    .uri(uri)
                    .headers(headers -> {
                        String auth = hubtelCustomerId + ":" + hubtelApiKey;
                        String encoded = java.util.Base64.getEncoder().encodeToString(auth.getBytes());
                        headers.set("Authorization", "Basic " + encoded);
                    })
                    .exchange((req, res) -> {
                        byte[] bytes = res.getBody() == null ? new byte[0] : res.getBody().readAllBytes();
                        return ResponseEntity.status(res.getStatusCode())
                                .contentType(res.getHeaders().getContentType())
                                .body(new String(bytes, java.nio.charset.StandardCharsets.UTF_8));
                    });

            return logHubtelOutcome("SMS", toE164, response);
        } catch (Exception ex) {
            log.error("Failed to send Hubtel SMS to {}: {}", toE164, ex.getMessage());
            return false;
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
}