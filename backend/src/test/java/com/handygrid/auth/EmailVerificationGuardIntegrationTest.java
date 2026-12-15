package com.handygrid.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Email-verification guard: unverified users may log in and read, but mutating
 * feature endpoints return 403 EMAIL_NOT_VERIFIED until the email is verified.
 * Registration via /api/auth/register leaves emailVerifiedAt null (the hole
 * this guard closes); the verified cases flip that column directly, as the
 * verify-email flow would.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EmailVerificationGuardIntegrationTest {

    private static final String DETAIL = "Verify your email to finish setting up your account.";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSessionRepository userSessionRepository;

    @BeforeEach
    void setUp() {
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void unverifiedUser_canStillLogIn() throws Exception {
        String token = register("unverified.login@example.com", "customer", false);
        assertThat(token).isNotBlank();
        assertThat(userRepository.findByEmailIgnoreCase("unverified.login@example.com").orElseThrow()
                .getEmailVerifiedAt()).isNull();

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"unverified.login@example.com\",\"password\":\"Password123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());
    }

    @Test
    void unverifiedUser_bookingCreation_isBlockedWithEmailNotVerified() throws Exception {
        String token = register("unverified.booking@example.com", "customer", false);

        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"))
                .andExpect(jsonPath("$.detail").value(DETAIL))
                .andExpect(jsonPath("$.title").value(DETAIL))
                .andExpect(jsonPath("$.errors").isArray())
                .andExpect(jsonPath("$.errors.length()").value(0));

        // The v1 customer-dashboard booking creation endpoint is restricted too.
        mockMvc.perform(post("/api/v1/customer/bookings")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scheduledDate\":\"" + LocalDate.now().plusDays(1) + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
    }

    @Test
    void unverifiedUser_paymentInitialize_isBlockedWithEmailNotVerified() throws Exception {
        String token = register("unverified.payment@example.com", "customer", false);

        mockMvc.perform(post("/api/payments/initialize")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":999999}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"))
                .andExpect(jsonPath("$.detail").value(DETAIL))
                .andExpect(jsonPath("$.title").value(DETAIL));
    }

    @Test
    void unverifiedUser_providerServiceCreate_isBlockedWithEmailNotVerified() throws Exception {
        String token = register("unverified.provider@example.com", "provider", false);

        mockMvc.perform(post("/api/v1/providers/me/services")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Deep cleaning\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
    }

    @Test
    void verifiedUser_passesGuardOnBookingAndPaymentEndpoints() throws Exception {
        String token = register("verified.user@example.com", "customer", true);

        // Unknown service: downstream booking logic answers 404, not the guard's 403.
        MvcResult bookingResult = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody()))
                .andExpect(status().isNotFound())
                .andReturn();
        assertThat(bookingResult.getResponse().getContentAsString())
                .doesNotContain(EmailVerificationGuardFilter.CODE);

        // Unknown booking: payment initialization answers 404, not the guard's 403.
        MvcResult paymentResult = mockMvc.perform(post("/api/payments/initialize")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":999999}"))
                .andExpect(status().isNotFound())
                .andReturn();
        assertThat(paymentResult.getResponse().getContentAsString())
                .doesNotContain(EmailVerificationGuardFilter.CODE);
    }

    @Test
    void unverifiedUser_getMyBookings_isAllowed() throws Exception {
        String token = register("unverified.reads@example.com", "customer", false);

        MvcResult result = mockMvc.perform(get("/api/bookings/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(result.getResponse().getContentAsString())
                .doesNotContain(EmailVerificationGuardFilter.CODE);
    }

    @Test
    void unauthenticatedRestrictedPost_isUnauthorizedNotGuardBlocked() throws Exception {
        mockMvc.perform(post("/api/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/payments/initialize")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingId\":999999}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void paystackWebhook_isExplicitlyExcludedFromGuard() throws Exception {
        String token = register("unverified.webhook@example.com", "customer", false);

        // Even with an unverified user's token attached, the webhook path is
        // excluded: the request reaches the controller, which rejects the
        // missing signature with 401 instead of the guard's 403.
        MvcResult result = mockMvc.perform(post("/api/payments/webhooks/paystack")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized())
                .andReturn();
        assertThat(result.getResponse().getContentAsString())
                .doesNotContain(EmailVerificationGuardFilter.CODE);
    }

    private String register(String email, String role, boolean verified) throws Exception {
        RegisterRequest request = new RegisterRequest();
        request.setFullName("Guard Tester");
        request.setEmail(email);
        request.setPhone(String.format("+23354%07d", Math.abs(email.hashCode() % 10000000)));
        request.setRole(role);
        request.setLocality("Takoradi");
        request.setPassword("Password123!");
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn();
        if (verified) {
            userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
                user.setEmailVerifiedAt(LocalDateTime.now());
                userRepository.save(user);
            });
        }
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("accessToken").asText();
    }

    private String bookingBody() {
        return "{"
                + "\"serviceId\":999999,"
                + "\"bookingType\":\"INSTANT\","
                + "\"scheduledStart\":\"" + LocalDate.now().plusDays(1) + "T10:00:00\","
                + "\"serviceAddress\":\"12 Beach Road, Takoradi\""
                + "}";
    }
}
