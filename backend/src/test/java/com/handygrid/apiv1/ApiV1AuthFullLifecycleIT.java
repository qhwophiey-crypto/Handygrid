package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.JwtTokenProvider;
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
 * HG-10: one journey through the whole customer auth lifecycle against the
 * real controllers, services, security chain, repositories and JWT signing.
 * Only the external Brevo send is mocked so the real 6-digit code and reset
 * token can be captured and used exactly like a user reading their inbox.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1AuthFullLifecycleIT {

    private static final String TEST_SECRET = "handygrid-test-secret-key-at-least-256-bits-long-for-unit-tests";
    private static final String EMAIL = "journey.full@example.com";
    private static final String PHONE = "0241234567";
    private static final String PASSWORD = "StrongPassword123";

    @MockitoBean private BrevoEmailService brevoEmailService;

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private EmailVerificationCodeRepository verificationCodeRepository;
    @Autowired private PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private UserRepository userRepository;

    private final List<String> sentEmails = new ArrayList<>();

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
    void stubBrevo() {
        sentEmails.clear();
        reset(brevoEmailService);
        when(brevoEmailService.isConfigured()).thenReturn(true);
        when(brevoEmailService.send(anyString(), anyString(), anyString())).thenAnswer(invocation -> {
            sentEmails.add(invocation.getArgument(2));
            return true;
        });
    }

    @Test
    void completeAuthenticationLifecycle_fromRegistrationToPasswordReset() throws Exception {
        // 1. Register: 201 PENDING, real OTP generated and emailed (captured).
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Journey",
                                "lastName", "Tester",
                                "email", EMAIL,
                                "phone", PHONE,
                                "password", PASSWORD,
                                "consentAcceptedAt", "2026-12-15T00:00:00Z"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.nextStep").value("EMAIL_VERIFICATION"));
        assertThat(sentEmails).hasSize(1);
        String verificationCode = sixDigits(sentEmails.get(0));
        User user = userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow();
        assertThat(user.getEmailVerifiedAt()).isNull();

        // 2. Wrong code is rejected; scripted code verifies; reuse is rejected.
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", "000000"))))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", verificationCode))))
                .andExpect(status().isNoContent());
        assertThat(userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow().getEmailVerifiedAt()).isNotNull();
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", verificationCode))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERIFICATION_ALREADY_USED"));

        // 3. Login works, wrong password is generic 401, protected route works.
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("identifier", EMAIL, "password", "WrongPassword123"))))
                .andExpect(status().isUnauthorized());
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("identifier", EMAIL, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String accessToken = loginJson.path("accessToken").asText();
        Cookie refreshCookie = loginResult.getResponse().getCookie("HG_REFRESH_TOKEN");
        assertThat(accessToken).isNotBlank();
        assertThat(refreshCookie).isNotNull();
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());

        // 4. Expired access token and expired refresh session are rejected.
        User current = userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow();
        String expiredAccess = new JwtTokenProvider(TEST_SECRET, -60_000, 60_000)
                .generateAccessToken(current);
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + expiredAccess))
                .andExpect(status().isUnauthorized());
        String expiredRefresh = new JwtTokenProvider(TEST_SECRET, 60_000, -60_000)
                .generateRefreshToken(current);
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("Cookie", "HG_REFRESH_TOKEN=" + expiredRefresh))
                .andExpect(status().isUnauthorized());

        // 5. Unauthorized accesses: anonymous 401, customer on admin API 403.
        mockMvc.perform(get("/api/v1/users/me"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/metrics").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());

        // 6. Refresh rotates, old cookie dies.
        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh").cookie(refreshCookie))
                .andExpect(status().isOk())
                .andReturn();
        Cookie rotated = refreshResult.getResponse().getCookie("HG_REFRESH_TOKEN");
        String rotatedAccess = objectMapper.readTree(refreshResult.getResponse().getContentAsString())
                .path("accessToken").asText();
        assertThat(rotated).isNotNull();
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(refreshCookie))
                .andExpect(status().isUnauthorized());

        // 7. Logout kills the access token and refresh session.
        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + rotatedAccess)
                        .cookie(rotated))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + rotatedAccess))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(rotated))
                .andExpect(status().isUnauthorized());

        // 8. Log back in, request password reset, capture emailed token, reset.
        MvcResult secondLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("identifier", EMAIL, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        String liveAccess = objectMapper.readTree(secondLogin.getResponse().getContentAsString())
                .path("accessToken").asText();
        sentEmails.clear();
        mockMvc.perform(post("/api/v1/auth/password/forgot")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", EMAIL))))
                .andExpect(status().isNoContent());
        assertThat(sentEmails).hasSize(1);
        String resetToken = resetTokenFrom(sentEmails.get(0));
        String newPassword = "NewStrongPassword456";
        mockMvc.perform(post("/api/v1/auth/password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", resetToken,
                                "newPassword", newPassword))))
                .andExpect(status().isNoContent());

        // 9. Old password and old access token are dead; new password works;
        // reset token is single use.
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("identifier", EMAIL, "password", PASSWORD))))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + liveAccess))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("identifier", EMAIL, "password", newPassword))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", resetToken,
                                "newPassword", "ThirdStrongPassword789"))))
                .andExpect(status().isGone());
    }

    private static String sixDigits(String text) {
        Matcher matcher = Pattern.compile("\\b(\\d{6})\\b").matcher(text);
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }

    private static String resetTokenFrom(String text) {
        Matcher matcher = Pattern.compile("token=([A-Za-z0-9-]+)").matcher(text);
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }
}
