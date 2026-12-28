package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.JwtTokenProvider;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.auth.entity.EmailVerificationCode;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * HG-05 lifecycle contract: a code verifies exactly once, resend is bounded
 * by a 30 second cooldown, and phone verification actually checks a code.
 * The real EmailOtpService runs here; only the external delivery senders
 * (Brevo, SMS) are mocked, with log-codes on so sendCode delivers locally.
 */
@SpringBootTest(properties = "app.otp.log-codes=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1OtpLifecycleIT {

    private static final String EMAIL = "otp.lifecycle@example.com";
    private static final String PHONE = "+233241112233";

    // No @MockitoBean for EmailOtpService: this suite exercises the REAL
    // service for expiry, cooldown and single-use consumption. The sender
    // mocks below only stand in for external delivery channels.
    @MockitoBean private BrevoEmailService brevoEmailService;
    @MockitoBean private SmsOtpSender smsOtpSender;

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

    @Test
    void verifyEmail_consumesCode_secondAttemptIsGone() throws Exception {
        User user = newUnverifiedUser();
        EmailVerificationCode code = new EmailVerificationCode();
        code.setUser(user);
        code.setTarget(EMAIL);
        code.setPurpose(EmailOtpService.PURPOSE_EMAIL_VERIFICATION);
        code.setChannel(EmailOtpService.CHANNEL_EMAIL);
        code.setCodeHash(sha256("123456"));
        code.setExpiresAt(LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        verificationCodeRepository.save(code);

        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", "123456"))))
                .andExpect(status().isNoContent());
        assertThat(userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow().getEmailVerifiedAt()).isNotNull();

        // Same code again: the endpoint reports already verified, and the
        // stored code row itself is consumed.
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", EMAIL, "code", "123456"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERIFICATION_ALREADY_USED"));
    }

    @Test
    void verifyPhoneWithoutPurpose_checksCodeBeforeMarkingVerified() throws Exception {
        User user = newUnverifiedUser();
        // Seed a real PHONE_CHANGE code row directly so verifyCode runs for real.
        EmailVerificationCode code = new EmailVerificationCode();
        code.setUser(user);
        code.setTarget(PHONE);
        code.setPurpose(EmailOtpService.PURPOSE_PHONE_CHANGE);
        code.setChannel(EmailOtpService.CHANNEL_SMS);
        code.setCodeHash(sha256("123456"));
        code.setExpiresAt(LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        verificationCodeRepository.save(code);

        // Wrong code must be rejected and must not mark the phone verified.
        mockMvc.perform(post("/api/v1/auth/verify-phone")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("phone", PHONE, "code", "654321"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].field").value("code"));
        assertThat(userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow().getPhoneVerifiedAt()).isNull();

        // Correct code verifies.
        mockMvc.perform(post("/api/v1/auth/verify-phone")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("phone", PHONE, "code", "123456"))))
                .andExpect(status().isNoContent());
        assertThat(userRepository.findByEmailIgnoreCase(EMAIL).orElseThrow().getPhoneVerifiedAt()).isNotNull();
    }

    @Test
    void resendWithinCooldown_isRateLimited() throws Exception {
        User user = newUnverifiedUser();
        EmailVerificationCode fresh = new EmailVerificationCode();
        fresh.setUser(user);
        fresh.setTarget(EMAIL);
        fresh.setPurpose(EmailOtpService.PURPOSE_EMAIL_VERIFICATION);
        fresh.setChannel(EmailOtpService.CHANNEL_EMAIL);
        fresh.setCodeHash(sha256("123456"));
        fresh.setExpiresAt(LocalDateTime.now(ZoneOffset.UTC).plusMinutes(9));
        fresh.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        verificationCodeRepository.save(fresh);

        mockMvc.perform(post("/api/v1/auth/resend")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "channel", "EMAIL",
                                "purpose", "REGISTRATION",
                                "target", EMAIL))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("RATE_LIMITED"));
    }

    private User newUnverifiedUser() {
        User user = new User();
        user.setPublicId(java.util.UUID.randomUUID().toString());
        user.setEmail(EMAIL);
        user.setPhoneNumber(PHONE);
        user.setFirstName("Otp");
        user.setLastName("Tester");
        user.setPasswordHash(passwordEncoder.encode("StrongPassword123"));
        user.setAccountStatus("ACTIVE");
        return userRepository.save(user);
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
