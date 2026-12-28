package com.handygrid.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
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
 * Legacy /api/auth surface now respects the same verification gate as v1:
 * registration issues tokens that stay unusable, login answers 403 while
 * unverified, refresh refuses the session, and verifying the account makes
 * the normal flow work.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EmailVerificationGuardIntegrationTest {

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
    void unverifiedLegacyToken_isNotAuthenticated() throws Exception {
        JsonNode data = register("unverified.token@example.com");

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + data.path("accessToken").asText()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + data.path("accessToken").asText()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unverifiedLegacyLogin_isForbidden() throws Exception {
        register("unverified.login@example.com");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"unverified.login@example.com\",\"password\":\"Password123!\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void unverifiedLegacyRefresh_isRejected() throws Exception {
        JsonNode data = register("unverified.refresh@example.com");

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                java.util.Map.of("refreshToken", data.path("refreshToken").asText()))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void verifiedUser_logsInAndUsesLegacyToken() throws Exception {
        JsonNode data = register("verified.user@example.com");
        userRepository.findByEmailIgnoreCase("verified.user@example.com").ifPresent(user -> {
            user.setEmailVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
        });

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + data.path("accessToken").asText()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"verified.user@example.com\",\"password\":\"Password123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());
    }

    private JsonNode register(String email) throws Exception {
        RegisterRequest request = new RegisterRequest();
        request.setFullName("Gate Tester");
        request.setEmail(email);
        request.setPhone(String.format("+23354%07d", Math.abs(email.hashCode() % 10000000)));
        request.setRole("customer");
        request.setLocality("Takoradi");
        request.setPassword("Password123!");
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(json.path("data").path("accessToken").asText()).isNotBlank();
        return json.path("data");
    }
}
