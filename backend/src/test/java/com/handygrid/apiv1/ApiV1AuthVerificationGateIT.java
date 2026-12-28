package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Verification gate contract: unverified accounts cannot sign in, old
 * unverified tokens and refresh sessions are rejected, and completing
 * registration verification by email or SMS issues a real session right away.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1AuthVerificationGateIT {

    private static final String EMAIL = "gate.new@example.com";
    private static final String PHONE = "0241234567";
    private static final String PASSWORD = "StrongPassword123";

    @MockitoBean private BrevoEmailService brevoEmailService;
    @MockitoBean private SmsOtpSender smsOtpSender;

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private EmailOtpService emailOtpService;
    @Autowired private EmailVerificationCodeRepository verificationCodeRepository;
    @Autowired private PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private UserRepository userRepository;

    private final List<String> sentEmails = new ArrayList<>();
    private final List<String> sentSms = new ArrayList<>();

    @BeforeEach
    @AfterEach
    void cleanDatabase() {
        verificationCodeRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userSessionRepository.deleteAll();
        providerRepository.deleteAll();
        userRepository.deleteAll();
    }

    @BeforeEach
    void stubDelivery() {
        sentEmails.clear();
        sentSms.clear();
        reset(brevoEmailService, smsOtpSender);
        when(brevoEmailService.isConfigured()).thenReturn(true);
        when(brevoEmailService.send(anyString(), anyString(), anyString())).thenAnswer(invocation -> {
            sentEmails.add(invocation.getArgument(2));
            return true;
        });
        when(smsOtpSender.isConfigured()).thenReturn(true);
        when(smsOtpSender.send(anyString(), anyString())).thenAnswer(invocation -> {
            sentSms.add(invocation.getArgument(1));
            return true;
        });
    }

    @Test
    void unverifiedLogin_returnsAccountPendingWithoutTokensOrCookie() throws Exception {
        register();
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", PASSWORD))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_PENDING"))
                .andExpect(jsonPath("$.email").value(EMAIL))
                .andExpect(jsonPath("$.accessToken").doesNotExist());

        // Wrong password still gets the neutral 401 first: pending status is
        // only revealed after the password checks out.
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", "WrongPassword123"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void verifyRegistrationByEmail_issuesSessionAndUnblocksLogin() throws Exception {
        register();
        assertThat(sentEmails).hasSize(1);
        String code = sixDigits(sentEmails.get(0));

        MvcResult verified = mockMvc.perform(post("/api/v1/auth/verify-registration")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", code, "channel", "EMAIL"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.emailVerifiedAt").isNotEmpty())
                .andExpect(jsonPath("$.user.roles[0]").value("CUSTOMER"))
                .andReturn();
        String accessToken = objectMapper.readTree(verified.getResponse().getContentAsString())
                .path("accessToken").asText();
        Cookie refreshCookie = verified.getResponse().getCookie("HG_REFRESH_TOKEN");
        assertThat(refreshCookie).isNotNull();
        assertThat(userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow().getEmailVerifiedAt()).isNotNull();

        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(EMAIL));
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(refreshCookie))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", PASSWORD))))
                .andExpect(status().isOk());

        // Reusing the consumed registration code is a dead end.
        mockMvc.perform(post("/api/v1/auth/verify-registration")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", code, "channel", "EMAIL"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERIFICATION_ALREADY_USED"));
    }

    @Test
    void verifyRegistrationBySms_marksPhoneVerifiedAndAllowsLogin() throws Exception {
        register();
        User user = userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow();
        sentSms.clear();
        emailOtpService.sendCode(
                user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, user.getPhoneNumber(), EmailOtpService.CHANNEL_SMS);
        assertThat(sentSms).hasSize(1);
        String smsCode = sixDigits(sentSms.get(0));
        assertThat(sentSms.get(0)).contains("@" + "localhost #" + smsCode);

        mockMvc.perform(post("/api/v1/auth/verify-registration")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", smsCode, "channel", "SMS"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.phoneVerifiedAt").isNotEmpty())
                .andExpect(jsonPath("$.user.emailVerifiedAt").doesNotExist());

        User verified = userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow();
        assertThat(verified.getPhoneVerifiedAt()).isNotNull();
        assertThat(verified.getEmailVerifiedAt()).isNull();

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", PASSWORD))))
                .andExpect(status().isOk());
    }

    @Test
    void verifyRegistration_wrongChannelIsRejectedWithoutConsumingTheCode() throws Exception {
        register();
        String emailCode = sixDigits(sentEmails.get(0));

        mockMvc.perform(post("/api/v1/auth/verify-registration")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", emailCode, "channel", "SMS"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].field").value("code"));
        assertThat(userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow().getEmailVerifiedAt()).isNull();

        // The email code is still usable on its real channel.
        mockMvc.perform(post("/api/v1/auth/verify-registration")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", emailCode, "channel", "EMAIL"))))
                .andExpect(status().isOk());
    }

    @Test
    void verifyRegistration_expiredCodeIsGone() throws Exception {
        register();
        verificationCodeRepository.findAll().forEach(code -> {
            code.setExpiresAt(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC).minusMinutes(1));
            verificationCodeRepository.save(code);
        });
        mockMvc.perform(post("/api/v1/auth/verify-registration")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", "123456", "channel", "EMAIL"))))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.code").value("VERIFICATION_EXPIRED"));
    }

    @Test
    void unverifiedAccessAndRefreshTokensAreRejected() throws Exception {
        MvcResult registered = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Legacy Gate",
                                "email", "legacy.gate@example.com",
                                "phone", "0249876543",
                                "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode data = objectMapper.readTree(registered.getResponse().getContentAsString()).path("data");
        String accessToken = data.path("accessToken").asText();
        String refreshToken = data.path("refreshToken").asText();
        assertThat(accessToken).isNotBlank();
        assertThat(refreshToken).isNotBlank();

        // Unverified token is not authenticated (401 on protected surface).
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isUnauthorized());
        // Refresh session is rejected while unverified.
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(status().isUnauthorized());
        // Legacy login is gated too.
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", "legacy.gate@example.com", "password", PASSWORD))))
                .andExpect(status().isForbidden());

        // Once phone verified, the same login is allowed.
        User user = userRepository.findByEmailIgnoreCase("legacy.gate@example.com").orElseThrow();
        user.setPhoneVerifiedAt(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC));
        userRepository.save(user);
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", "legacy.gate@example.com", "password", PASSWORD))))
                .andExpect(status().isOk());
    }

    @Test
    void capabilitiesReflectConfiguredChannelsAndHideSmsWhenUnavailable() throws Exception {
        mockMvc.perform(get("/api/v1/auth/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.smsAvailable").value(true))
                .andExpect(jsonPath("$.channels[0]").value("EMAIL"))
                .andExpect(jsonPath("$.channels[1]").value("SMS"));

        reset(brevoEmailService, smsOtpSender);
        when(brevoEmailService.isConfigured()).thenReturn(false);
        when(smsOtpSender.isConfigured()).thenReturn(false);
        mockMvc.perform(get("/api/v1/auth/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.smsAvailable").value(false))
                .andExpect(jsonPath("$.emailAvailable").value(false))
                .andExpect(jsonPath("$.channels.length()").value(0));
    }

    private void register() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Gate",
                                "lastName", "Tester",
                                "email", EMAIL,
                                "phone", PHONE,
                                "password", PASSWORD,
                                "consentAcceptedAt", "2026-12-15T00:00:00Z"))))
                .andExpect(status().isCreated());
    }

    private static String sixDigits(String text) {
        Matcher matcher = Pattern.compile("\\b(\\d{6})\\b").matcher(text);
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }
}
