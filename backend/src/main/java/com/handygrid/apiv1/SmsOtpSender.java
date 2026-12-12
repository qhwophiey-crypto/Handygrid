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
 * Africa's Talking (AT_USERNAME/AT_API_KEY/AT_SENDER_ID) or Twilio
 * (TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER). When no provider
 * is configured the send is skipped loudly (the caller may still log the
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

    @Autowired
    public SmsOtpSender(
            RestClient.Builder restClientBuilder,
            @Value("${app.sms.provider:}") String provider,
            @Value("${app.sms.africastalking.username:sandbox}") String atUsername,
            @Value("${app.sms.africastalking.api-key:}") String atApiKey,
            @Value("${app.sms.africastalking.sender-id:}") String atSenderId,
            @Value("${app.sms.twilio.account-sid:}") String twilioAccountSid,
            @Value("${app.sms.twilio.auth-token:}") String twilioAuthToken,
            @Value("${app.sms.twilio.from-number:}") String twilioFromNumber) {
        this(restClientBuilder.build(), provider, atUsername, atApiKey, atSenderId,
                twilioAccountSid, twilioAuthToken, twilioFromNumber);
    }

    SmsOtpSender(
            RestClient restClient,
            String provider,
            String atUsername,
            String atApiKey,
            String atSenderId,
            String twilioAccountSid,
            String twilioAuthToken,
            String twilioFromNumber) {
        this.restClient = restClient;
        this.provider = provider == null ? "" : provider.trim().toLowerCase();
        this.atUsername = StringUtils.hasText(atUsername) ? atUsername : "sandbox";
        this.atApiKey = atApiKey;
        this.atSenderId = atSenderId;
        this.twilioAccountSid = twilioAccountSid;
        this.twilioAuthToken = twilioAuthToken;
        this.twilioFromNumber = twilioFromNumber;
    }

    public boolean isConfigured() {
        return switch (provider) {
            case "africastalking" -> StringUtils.hasText(atApiKey);
            case "twilio" -> StringUtils.hasText(twilioAccountSid)
                    && StringUtils.hasText(twilioAuthToken)
                    && StringUtils.hasText(twilioFromNumber);
            default -> false;
        };
    }

    public boolean send(String toE164, String message) {
        try {
            if ("africastalking".equals(provider)) {
                return sendAfricasTalking(toE164, message);
            }
            if ("twilio".equals(provider)) {
                return sendTwilio(toE164, message);
            }
            log.warn("SMS provider is not configured (SMS_PROVIDER='{}'); SMS to {} was not sent",
                    provider, toE164);
            return false;
        } catch (RestClientException ex) {
            log.error("Failed to send SMS to {}: {}", toE164, ex.getMessage());
            return false;
        }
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
