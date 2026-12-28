package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import java.util.HashMap;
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
    @Autowired private ProviderRepository providerRepository;

    @BeforeEach
    @AfterEach
    void cleanDatabase() {
        verificationCodeRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userSessionRepository.deleteAll();
        providerRepository.deleteAll();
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

    private String body(String firstName, String email, String phone, String password, Map<String, Object> provider)
            throws Exception {
        Map<String, Object> payload = new HashMap<>();
        payload.put("firstName", firstName);
        payload.put("lastName", "Tester");
        payload.put("email", email);
        payload.put("phone", phone);
        payload.put("password", password);
        payload.put("consentAcceptedAt", "2026-12-15T00:00:00Z");
        if (provider != null) {
            payload.put("provider", provider);
        }
        return objectMapper.writeValueAsString(payload);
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

    // ------------------------------------------------- HG-02 validation rules

    @Test
    void emailOverColumnLimit_returns422FieldErrorNot500() throws Exception {
        String longEmail = "a".repeat(190) + "@example.com";

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Ama", longEmail, "0241234506")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("email"));
    }

    @Test
    void commonPassword_returns422PasswordError() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Ama", "ama.weak@example.com", "0241234507", "password123", null)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("password"))
                .andExpect(jsonPath("$.errors[0].message")
                        .value("Choose a stronger password. Check the list under the field."));
    }

    @Test
    void providerBusinessNameOverLimit_returns422FieldError() throws Exception {
        Map<String, Object> provider = new HashMap<>();
        provider.put("providerType", "BUSINESS");
        provider.put("displayName", "Ama the Seamstress");
        provider.put("businessName", "B".repeat(161));
        provider.put("headline", "Custom dresses");
        provider.put("yearsOfExperience", 7);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Ama", "ama.biz@example.com", "0241234508", "StrongPassword123", provider)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("businessName"));
    }

    @Test
    void providerHeadlineOverLimit_returns422FieldError() throws Exception {
        Map<String, Object> provider = new HashMap<>();
        provider.put("providerType", "INDIVIDUAL");
        provider.put("displayName", "Ama the Seamstress");
        provider.put("headline", "h".repeat(121));
        provider.put("yearsOfExperience", 7);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Ama", "ama.headline@example.com", "0241234509", "StrongPassword123", provider)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("headline"));
    }

    @Test
    void providerRegistration_persistsCraftProfile() throws Exception {
        Map<String, Object> provider = new HashMap<>();
        provider.put("providerType", "INDIVIDUAL");
        provider.put("displayName", "Ama the Seamstress");
        provider.put("headline", "Custom dresses, finished in 5 days");
        provider.put("yearsOfExperience", 7);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("Ama", "ama.craft@example.com", "0241234510", "StrongPassword123", provider)))
                .andExpect(status().isCreated());

        User user = userRepository.findByEmailIgnoreCase("ama.craft@example.com").orElseThrow();
        assertThat(user.getRoles()).extracting(role -> role.getCode()).contains("PROVIDER");
        ProviderProfile profile = providerRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(profile.getDisplayName()).isEqualTo("Ama the Seamstress");
        assertThat(profile.getProviderType()).isEqualTo("INDIVIDUAL");
        assertThat(profile.getHeadline()).isEqualTo("Custom dresses, finished in 5 days");
        assertThat(profile.getYearsExperience()).isEqualTo(7);
    }
}
