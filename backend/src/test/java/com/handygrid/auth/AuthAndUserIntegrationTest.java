package com.handygrid.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.dto.LoginRequest;
import com.handygrid.auth.dto.LogoutRequest;
import com.handygrid.auth.dto.RefreshTokenRequest;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.dto.UpdateProfileRequest;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Owner: Member 6
 * Purpose: End-to-end integration tests for Sign Up (/api/auth/register), Log In (/api/auth/login),
 * Log Out (/api/auth/logout), Token Refresh (/api/auth/refresh), and User Profile (/api/users/me).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthAndUserIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserSessionRepository userSessionRepository;

    @BeforeEach
    void setUp() {
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void frontendSignUpLoginProfileAndLogoutFlow_worksEndToEnd() throws Exception {
        // 1. Frontend Sign Up (/create-account & AuthModal payload: fullName, email, role, locality)
        RegisterRequest registerReq = new RegisterRequest();
        registerReq.setFullName("Kofi Boateng");
        registerReq.setEmail("kofi.boateng@example.com");
        registerReq.setRole("provider");
        registerReq.setLocality("Windy Ridge, Takoradi");

        MvcResult registerResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.fullName").value("Kofi Boateng"))
                .andExpect(jsonPath("$.data.user.displayName").value("Kofi Boateng"))
                .andExpect(jsonPath("$.data.user.firstName").value("Kofi"))
                .andExpect(jsonPath("$.data.user.lastName").value("Boateng"))
                .andExpect(jsonPath("$.data.user.email").value("kofi.boateng@example.com"))
                .andExpect(jsonPath("$.data.user.role").value("provider"))
                .andExpect(jsonPath("$.data.user.locality").value("Windy Ridge, Takoradi"))
                .andReturn();

        JsonNode registerJson = objectMapper.readTree(registerResult.getResponse().getContentAsString());
        String accessToken = registerJson.path("data").path("accessToken").asText();

        // Verification is required before a customer session is accepted.
        userRepository.findByEmailIgnoreCase("kofi.boateng@example.com").ifPresent(user -> {
            user.setEmailVerifiedAt(java.time.LocalDateTime.now());
            userRepository.save(user);
        });

        // 2. Get current user profile with Bearer token
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.email").value("kofi.boateng@example.com"))
                .andExpect(jsonPath("$.data.role").value("provider"));

        // 3. Frontend email-only Login (/sign-in & AuthModal payload: { email })
        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail("kofi.boateng@example.com");

        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.displayName").value("Kofi Boateng"))
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String newAccessToken = loginJson.path("data").path("accessToken").asText();
        String newRefreshToken = loginJson.path("data").path("refreshToken").asText();

        // 4. Logout revokes access token and refresh session
        LogoutRequest logoutReq = new LogoutRequest(newRefreshToken);
        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + newAccessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(logoutReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // 5. Using the revoked access token after logout must return 401 Unauthorized
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + newAccessToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        // 6. Using the revoked refresh token after logout must return 401 Unauthorized
        RefreshTokenRequest refreshReq = new RefreshTokenRequest(newRefreshToken);
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(refreshReq)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void passwordBasedRegistrationLoginRefreshAndUpdateProfile_worksEndToEnd() throws Exception {
        // 1. Implementation Plan payload: { fullName, email, phone, password }
        RegisterRequest registerReq = new RegisterRequest();
        registerReq.setFullName("Ama Mensah");
        registerReq.setEmail("ama@example.com");
        registerReq.setPhone("0240000000");
        registerReq.setPassword("StrongPassword123");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.user.role").value("customer"))
                .andExpect(jsonPath("$.data.user.phone").value("0240000000"));

        // Verification is required before login is allowed.
        userRepository.findByEmailIgnoreCase("ama@example.com").ifPresent(user -> {
            user.setEmailVerifiedAt(java.time.LocalDateTime.now());
            userRepository.save(user);
        });

        // 2. Duplicate email registration returns 409 Conflict
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false));

        // 3. Login without password for a password-protected account returns 401 Unauthorized
        LoginRequest noPasswordLogin = new LoginRequest("ama@example.com", null);
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(noPasswordLogin)))
                .andExpect(status().isUnauthorized());

        // 4. Login with wrong password returns 401 Unauthorized
        LoginRequest wrongPasswordLogin = new LoginRequest("ama@example.com", "WrongPassword");
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrongPasswordLogin)))
                .andExpect(status().isUnauthorized());

        // 5. Login with correct password succeeds
        LoginRequest validLogin = new LoginRequest("ama@example.com", "StrongPassword123");
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validLogin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        JsonNode loginData = objectMapper.readTree(loginResult.getResponse().getContentAsString()).path("data");
        String accessToken = loginData.path("accessToken").asText();
        String refreshToken = loginData.path("refreshToken").asText();

        // 6. Update profile (/api/users/me)
        UpdateProfileRequest updateReq = new UpdateProfileRequest();
        updateReq.setFullName("Ama Serwaa Mensah");
        updateReq.setLocality("Anaji, Takoradi");
        updateReq.setPhone("0241112222");

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Ama Serwaa Mensah"))
                .andExpect(jsonPath("$.data.locality").value("Anaji, Takoradi"))
                .andExpect(jsonPath("$.data.phone").value("0241112222"));

        // 7. Refresh token rotates session and returns new tokens
        RefreshTokenRequest refreshReq = new RefreshTokenRequest(refreshToken);
        MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(refreshReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andReturn();

        String rotatedRefresh = objectMapper.readTree(refreshResult.getResponse().getContentAsString())
                .path("data").path("refreshToken").asText();
        assertThat(rotatedRefresh).isNotEqualTo(refreshToken);
    }
}
