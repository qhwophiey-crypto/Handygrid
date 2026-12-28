package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import java.util.Map;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * HG-01 contract tests for duplicate-account handling on the frontend-facing
 * registration endpoint (/api/v1/auth/register): a taken email and a taken
 * phone both answer 409, but with distinct machine codes so the form can put
 * the error on the right field.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1AuthRegistrationIT {

    // Registration contract only: OTP delivery has its own suites (HG-03/05).
    @MockitoBean private EmailOtpService emailOtpService;

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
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

    private String body(String firstName, String email, String phone) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "firstName", firstName,
                "lastName", "Tester",
                "email", email,
                "phone", phone,
                "password", "StrongPassword123",
                "consentAcceptedAt", "2026-12-15T00:00:00Z"));
    }

    private void register(String firstName, String email, String phone) throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(firstName, email, phone)))
                .andExpect(status().isCreated());
    }

    @Test
    void newAccount_returns201PendingVerification() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Ama", "ama.new@example.com", "0241234501")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.nextStep").value("EMAIL_VERIFICATION"));
    }

    @Test
    void duplicateEmail_returns409WithEmailTakenCode() throws Exception {
        register("Ama", "ama.dup@example.com", "0241234502");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Other", "ama.dup@example.com", "0241234599")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"))
                .andExpect(jsonPath("$.detail").value("An account with this email address already exists."));
    }

    @Test
    void duplicateEmailDifferentCase_returns409WithEmailTakenCode() throws Exception {
        register("Ama", "ama.case@example.com", "0241234503");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Other", "AMA.CASE@example.com", "0241234598")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
    }

    @Test
    void duplicatePhoneWithNewEmail_returns409WithPhoneTakenCode() throws Exception {
        register("Ama", "ama.phone@example.com", "0241234504");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Other", "other.phone@example.com", "0241234504")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PHONE_TAKEN"))
                .andExpect(jsonPath("$.detail").value("An account with this phone number already exists."));
    }

    @Test
    void duplicatePhoneInLocalFormatAgainstStoredInternational_returns409PhoneTaken() throws Exception {
        register("Ama", "ama.norm@example.com", "0241234505");

        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Other", "other.norm@example.com", "+233241234505")))
                .andExpect(status().isConflict())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(json.path("code").asText()).isEqualTo("PHONE_TAKEN");
    }
}
