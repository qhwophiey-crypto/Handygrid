package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.auth.entity.PasswordResetToken;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import jakarta.servlet.http.Cookie;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * HG-06 lifecycle contract: login issues a usable access token and a
 * rotating refresh cookie, logout kills both, and password recovery is
 * single use and revokes existing sessions.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1AuthLifecycleIT {

    private static final String EMAIL = "lifecycle@example.com";
    private static final String PHONE = "+233241112233";

    @MockitoBean private EmailOtpService emailOtpService;

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private EmailVerificationCodeRepository verificationCodeRepository;
    @Autowired private PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private UserRepository userRepository;

    @BeforeEach
    @AfterEach
    void cleanDatabase() {
        verificationCodeRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
    }

    private User seedUser() {
        User user = new User();
        user.setPublicId(java.util.UUID.randomUUID().toString());
        user.setEmail(EMAIL);
        user.setPhoneNumber(PHONE);
        user.setFirstName("Life");
        user.setLastName("Cycle");
        user.setPasswordHash(passwordEncoder.encode("StrongPassword123"));
        user.setAccountStatus("ACTIVE");
        user.setEmailVerifiedAt(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC));
        return userRepository.save(user);
    }

    private JsonNode login(String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private Cookie refreshCookie(MvcResult result) {
        return result.getResponse().getCookie("HG_REFRESH_TOKEN");
    }

    @Test
    void loginRefreshLogoutLifecycle_revokesBothTokens() throws Exception {
        seedUser();

        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", "StrongPassword123"))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode login = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String accessToken = login.path("accessToken").asText();
        Cookie cookie = refreshCookie(loginResult);
        assertThat(accessToken).isNotBlank();
        assertThat(cookie).isNotNull();

        // Access token works.
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());

        // Refresh rotates: old cookie value no longer works, new one does.
        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(cookie))
                .andExpect(status().isOk())
                .andReturn();
        Cookie rotated = refreshCookie(refreshResult);
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie))
                .andExpect(status().isUnauthorized());

        // Logout with the rotated cookie and current access token kills both.
        JsonNode refreshed = objectMapper.readTree(refreshResult.getResponse().getContentAsString());
        String newAccess = refreshed.path("accessToken").asText();
        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + newAccess)
                        .cookie(rotated))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + newAccess))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(rotated))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void refreshTokenPresentedAsBearer_isRejected() throws Exception {
        // Token-type confusion guard: a REFRESH token must never pass as an
        // access token even though it is a valid signed JWT.
        seedUser();
        JsonNode login = login("StrongPassword123");
        String accessToken = login.path("accessToken").asText();
        assertThat(accessToken).isNotBlank();

        // Recover the raw refresh token from the login response cookie by
        // re-login and reading Set-Cookie header value.
        MvcResult second = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", "StrongPassword123"))))
                .andExpect(status().isOk())
                .andReturn();
        Cookie cookie = refreshCookie(second);
        String rawRefresh = cookie.getValue();

        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + rawRefresh))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());
    }

    @Test
    void passwordRecovery_singleUseAndRevokesSessions() throws Exception {
        User user = seedUser();
        JsonNode login = login("StrongPassword123");
        String accessToken = login.path("accessToken").asText();

        // Forgot is neutral for unknown emails too.
        mockMvc.perform(post("/api/v1/auth/password/forgot")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "nobody@example.com"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/v1/auth/password/forgot")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", EMAIL))))
                .andExpect(status().isNoContent());

        PasswordResetToken stored = passwordResetTokenRepository.findAll().stream()
                .filter(t -> t.getUser().getId().equals(user.getId()))
                .findFirst().orElseThrow();
        // The raw token only exists in the emailed link (mocked sender), so
        // drive reset with a seeded known token row instead.
        PasswordResetToken known = new PasswordResetToken();
        known.setUser(user);
        known.setTokenHash(sha256("known-reset-token"));
        known.setExpiresAt(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(10));
        passwordResetTokenRepository.save(known);

        mockMvc.perform(post("/api/v1/auth/password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", "known-reset-token",
                                "newPassword", "NewStrongPassword123"))))
                .andExpect(status().isNoContent());

        // Old access token is dead (sessions revoked and cutoff applied),
        // old password is dead, new password logs in.
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", "StrongPassword123"))))
                .andExpect(status().isUnauthorized());
        login("NewStrongPassword123");
        // Second use of the same reset token is gone.
        mockMvc.perform(post("/api/v1/auth/password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", "known-reset-token",
                                "newPassword", "AnotherStrong123"))))
                .andExpect(status().isGone());
        assertThat(stored).isNotNull();
    }

    @Test
    void loginWrongPasswordAndUnknownIdentifier_areGeneric401() throws Exception {
        seedUser();
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", EMAIL, "password", "WrongPassword123"))))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", "ghost@example.com", "password", "StrongPassword123"))))
                .andExpect(status().isUnauthorized());
    }

    private static String sha256(String value) {
        try {
            java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }
}
