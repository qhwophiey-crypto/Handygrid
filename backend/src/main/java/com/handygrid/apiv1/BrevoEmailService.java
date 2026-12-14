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
 * Sends transactional emails via Brevo (formerly Sendinblue) API.
 * When BREVIO_API_KEY is configured, emails are sent through their REST API
 * instead of SMTP. Falls back to SMTP (mailSenderProvider) when not configured.
 * 
 * Brevo API: POST /v3/smtp/email with the api-key header authentication.
 * Doc: https://developers.brevo.com/docs/sendtransactionalemail
 */
@Component
public class BrevoEmailService {

    private static final Logger log = LoggerFactory.getLogger(BrevoEmailService.class);

    private final RestClient restClient;
    private final String brevoApiKey;
    private final String brevoSenderEmail;
    private final String brevoSenderName;
    private final String brevoApiUrl;

    public BrevoEmailService(
            RestClient.Builder restClientBuilder,
            // application.yml defines these under spring.brevo.* (env BREVTO_*).
            // Reading app.brevo.* here left Brevo permanently unconfigured
            // outside the local profile, which redefines them under app.*.
            @Value("${spring.brevo.api-key:}") String brevoApiKey,
            @Value("${spring.brevo.sender-email:}") String brevoSenderEmail,
            @Value("${spring.brevo.sender-name:HandyGrid}") String brevoSenderName,
            @Value("${spring.brevo.api-url:https://api.brevo.com/v3/smtp/email}") String brevoApiUrl) {
        this.restClient = restClientBuilder.build();
        this.brevoApiKey = brevoApiKey;
        this.brevoSenderEmail = brevoSenderEmail;
        this.brevoSenderName = brevoSenderName != null ? brevoSenderName : "HandyGrid";
        this.brevoApiUrl = brevoApiUrl;
    }

    public boolean isConfigured() {
        return StringUtils.hasText(brevoApiKey) && StringUtils.hasText(brevoSenderEmail);
    }

    /**
     * Sends an email via Brevo API.
     * @param to Recipient email address
     * @param subject Email subject
     * @param text Plain text body
     * @return true if sent successfully, false otherwise
     */
    public boolean send(String to, String subject, String text) {
        if (!isConfigured()) {
            log.debug("Brevo not configured; SMTP fallback will be used");
            return false;
        }

        try {
            var sender = java.util.Map.of(
                    "email", brevoSenderEmail,
                    "name", brevoSenderName
            );
            var body = java.util.Map.of(
                    "sender", sender,
                    "to", java.util.List.of(java.util.Map.of("email", to)),
                    "subject", subject,
                    // Brevo requires textContent/htmlContent; "text" is rejected 400.
                    "textContent", text
            );

            ResponseEntity<String> response = restClient.post()
                    .uri(brevoApiUrl)
                    // Brevo v3 personal API keys authenticate via the api-key
                    // header; an Authorization Bearer token is rejected 401.
                    .header("api-key", brevoApiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .exchange((req, res) -> {
                        byte[] bytes = res.getBody() == null ? new byte[0] : res.getBody().readAllBytes();
                        return ResponseEntity.status(res.getStatusCode())
                                .contentType(res.getHeaders().getContentType())
                                .body(new String(bytes, java.nio.charset.StandardCharsets.UTF_8));
                    });

            return logBrevoOutcome("Email", to, response);
        } catch (Exception ex) {
            log.error("Failed to send Brevo email to {}: {}", to, ex.getMessage());
            return false;
        }
    }

    private boolean logBrevoOutcome(String channel, String to, ResponseEntity<String> response) {
        String snippet = response.getBody() == null
                ? ""
                : response.getBody().substring(0, Math.min(300, response.getBody().length()));
        if (response.getStatusCode().is2xxSuccessful()) {
            log.info("Brevo {} to {} -> HTTP {} {}", channel, to, response.getStatusCode().value(), snippet);
            return true;
        }
        log.error("Brevo {} to {} rejected -> HTTP {} {} (check API key and sender domain)",
                channel, to, response.getStatusCode().value(), snippet);
        return false;
    }
}