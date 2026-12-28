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

class SmsOtpSenderTest {

    @Test
    void africastalkingSendPostsFormWithApiKeyHeader() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        SmsOtpSender sender = new SmsOtpSender(
                builder.build(), "africastalking", "sandbox", "test-key", "", "", "", "", "", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        server.expect(requestTo("https://api.africastalking.com/version1/messaging"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("apiKey", "test-key"))
                .andExpect(content().string(containsString("username=sandbox")))
                .andExpect(content().string(containsString("message=Your+HandyGrid+code+is+123456")))
                .andRespond(withSuccess(
                        "{\"SMSMessageData\":{\"Message\":\"Sent\",\"Recipients\":[{\"status\":\"Success\"}]}}",
                        MediaType.APPLICATION_JSON));

        assertThat(sender.isConfigured()).isTrue();
        assertThat(sender.send("+233241112233", "Your HandyGrid code is 123456")).isTrue();
        server.verify();
    }

    @Test
    void hellioSendPostsJsonWithBearerAuth() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        SmsOtpSender sender = new SmsOtpSender(
                builder.build(), "hellio", "sandbox", "", "", "", "", "", "hellio-test-key", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        server.expect(requestTo("https://api.helliomessaging.com/v1/sms/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer hellio-test-key"))
                .andExpect(content().string(containsString("\"sender\":\"Hellio\"")))
                .andExpect(content().string(containsString("\"recipients\":[\"+233241112233\"]")))
                .andExpect(content().string(containsString("Your HandyGrid code is 123456")))
                .andRespond(withSuccess(
                        "{\"data\":{\"reference\":\"9f8c1a2b\",\"status\":\"queued\",\"segments\":1,\"currency\":\"GHS\"}}",
                        MediaType.APPLICATION_JSON));

        assertThat(sender.isConfigured()).isTrue();
        assertThat(sender.send("+233241112233", "Your HandyGrid code is 123456")).isTrue();
        server.verify();
    }

    @Test
    void hellioVoiceSendPostsTextWithBearerAuthAndDigitsOnlyRecipient() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        SmsOtpSender sender = new SmsOtpSender(
                builder.build(), "hellio", "sandbox", "", "", "", "", "", "hellio-test-key", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        server.expect(requestTo("https://api.helliomessaging.com/v1/voice/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer hellio-test-key"))
                .andExpect(content().string(containsString("\"recipients\":[\"233241112233\"]")))
                .andExpect(content().string(containsString("I repeat, 123456")))
                .andRespond(withSuccess(
                        "{\"data\":{\"reference\":\"9f8c1a2b\",\"status\":\"queued\"}}",
                        MediaType.APPLICATION_JSON));

        assertThat(sender.sendVoice("+233241112233",
                "Your HandyGrid verification code is 123456. I repeat, 123456.")).isTrue();
        server.verify();
    }

    @Test
    void hubtelSendGetsWithBasicAuthAndEncodedParams() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        SmsOtpSender sender = new SmsOtpSender(
                builder.build(), "hubtel", "sandbox", "", "", "", "", "", "", "Hellio",
                "cust-123", "hubtel-key", "Handy Grid", "http://api.hubtel.com");

        String expectedAuth = "Basic " + java.util.Base64.getEncoder()
                .encodeToString("cust-123:hubtel-key".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        server.expect(requestTo("http://api.hubtel.com/sms/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", expectedAuth))
                .andExpect(content().string(containsString("mesmid=handygrid_otp")))
                .andExpect(content().string(containsString("from=Handy+Grid")))
                .andExpect(content().string(containsString("to=%2B233241112233")))
                .andExpect(content().string(containsString("text=Your+HandyGrid+code+is+123456")))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

        assertThat(sender.isConfigured()).isTrue();
        assertThat(sender.send("+233241112233",
                "Your HandyGrid code is 123456. It expires in 10 minutes.")).isTrue();
        server.verify();
    }

    @Test
    void hubtelWithoutCredentialsIsNotConfiguredAndDoesNotSend() {
        RestClient client = RestClient.builder().build();
        SmsOtpSender sender = new SmsOtpSender(client, "hubtel", "sandbox", "", "", "", "", "", "", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        assertThat(sender.isConfigured()).isFalse();
        assertThat(sender.send("+233241112233", "Your HandyGrid code is 123456")).isFalse();
    }

    @Test
    void hellioWithoutApiKeyIsNotConfigured() {
        RestClient client = RestClient.builder().build();
        SmsOtpSender sender = new SmsOtpSender(client, "hellio", "sandbox", "", "", "", "", "", "", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        assertThat(sender.isConfigured()).isFalse();
        assertThat(sender.send("+233241112233", "Your HandyGrid code is 123456")).isFalse();
    }

    @Test
    void unconfiguredProviderReportsNotConfiguredAndDoesNotSend() {
        RestClient client = RestClient.builder().build();
        SmsOtpSender sender = new SmsOtpSender(client, "", "sandbox", "", "", "", "", "", "", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        assertThat(sender.isConfigured()).isFalse();
        assertThat(sender.send("+233241112233", "Your HandyGrid code is 123456")).isFalse();
    }

    @Test
    void africastalkingWithoutApiKeyIsNotConfigured() {
        RestClient client = RestClient.builder().build();
        SmsOtpSender sender = new SmsOtpSender(client, "africastalking", "sandbox", "", "", "", "", "", "", "Hellio",
                "", "", "Hubtel", "http://api.hubtel.com");

        assertThat(sender.isConfigured()).isFalse();
        assertThat(sender.send("+233241112233", "Your HandyGrid code is 123456")).isFalse();
    }
}
