package com.handygrid.apiv1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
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
    void sendUsesApiKeyHeader() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        BrevoEmailService service = new BrevoEmailService(
                builder, "test-key", "sender@handygrid.test", "HandyGrid",
                "https://api.brevo.com/v3/smtp/email");

        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("api-key", "test-key"))
                .andExpect(content().string(containsString("\"textContent\"")))
                .andRespond(withSuccess("{\"messageId\":\"abc\"}", MediaType.APPLICATION_JSON));

        assertThat(service.send("user@example.com", "Subject", "Body")).isTrue();
        server.verify();
    }

    @Test
    void notConfiguredWhenSenderMissing() {
        assertThat(service("test-key", "").isConfigured()).isFalse();
    }
}
