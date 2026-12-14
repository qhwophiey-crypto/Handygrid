package com.handygrid.apiv1;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class BrevoEmailServiceTest {

    private BrevoEmailService service(String apiKey, String senderEmail) {
        return new BrevoEmailService(
                RestClient.builder(), apiKey, senderEmail, "HandyGrid",
                "https://api.brevo.com/v3/smtp/email");
    }

    @Test
    void configuredWhenKeyAndSenderPresent() {
        assertThat(service("test-key", "sender@handygrid.test").isConfigured()).isTrue();
    }

    @Test
    void notConfiguredWhenKeyMissing() {
        assertThat(service("", "sender@handygrid.test").isConfigured()).isFalse();
    }

    @Test
    void notConfiguredWhenSenderMissing() {
        assertThat(service("test-key", "").isConfigured()).isFalse();
    }
}
