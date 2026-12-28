package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.user.RoleRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * HG-07 role matrix: CUSTOMER, PROVIDER, ADMIN and SUPER_ADMIN against the
 * real security chain. Admin surfaces accept admin-store tokens only;
 * customer surfaces never accept admin-store tokens; the users-table
 * ADMIN role alone grants nothing.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1RoleAuthorizationIT {

    private static final String PASSWORD = "StrongPassword123";

    @MockitoBean private EmailOtpService emailOtpService;

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private EmailVerificationCodeRepository verificationCodeRepository;
    @Autowired private PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private AdminUserRepository adminUserRepository;

    @BeforeEach
    @AfterEach
    void cleanDatabase() {
        verificationCodeRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userSessionRepository.deleteAll();
        providerRepository.deleteAll();
        adminUserRepository.deleteAll();
        userRepository.deleteAll();
    }

    private String customerToken(String email, String phone, String... roleCodes) throws Exception {
        User user = new User();
        user.setPublicId(UUID.randomUUID().toString());
        user.setEmail(email);
        user.setPhoneNumber(phone);
        user.setFirstName("Role");
        user.setLastName("Tester");
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        user.setAccountStatus("ACTIVE");
        user.setEmailVerifiedAt(LocalDateTime.now());
        Set<Role> roles = new HashSet<>();
        for (String code : roleCodes) {
            roles.add(roleRepository.findByCodeIgnoreCase(code)
                    .orElseGet(() -> roleRepository.save(new Role(code, code, code + " role"))));
        }
        user.setRoles(roles);
        userRepository.save(user);
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", email, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("accessToken").asText();
    }

    private String adminToken(String email, String role) throws Exception {
        AdminUser admin = new AdminUser();
        admin.setPublicId(UUID.randomUUID().toString());
        admin.setEmail(email);
        admin.setFirstName("Admin");
        admin.setLastName("Tester");
        admin.setRole(role);
        admin.setStatus(AdminUser.STATUS_ACTIVE);
        admin.setEmailVerifiedAt(LocalDateTime.now());
        admin.setPasswordHash(passwordEncoder.encode(PASSWORD));
        adminUserRepository.save(admin);
        MvcResult result = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("accessToken").asText();
    }

    @Test
    void customerToken_cannotReadAdminMetrics() throws Exception {
        String token = customerToken("cust@example.com", "+233241110001", "CUSTOMER");
        mockMvc.perform(get("/api/v1/admin/metrics").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void providerToken_cannotReadAdminMetrics() throws Exception {
        String token = customerToken("prov@example.com", "+233241110002", "PROVIDER");
        mockMvc.perform(get("/api/v1/admin/metrics").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void usersTableAdminRole_aloneGrantsNoAdminAccess() throws Exception {
        String token = customerToken("legacy.admin@example.com", "+233241110003", "ADMIN");
        mockMvc.perform(get("/api/v1/admin/metrics").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminStoreAdmin_canReadMetricsButCannotCreateAccounts() throws Exception {
        String token = adminToken("plain.admin@example.com", AdminUser.ROLE_ADMIN);
        mockMvc.perform(get("/api/v1/admin/metrics").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/accounts").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void superAdmin_canListAndCreateAdminAccounts() throws Exception {
        String token = adminToken("super.admin@example.com", AdminUser.ROLE_SUPER_ADMIN);
        mockMvc.perform(get("/api/v1/admin/accounts").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.admins").isArray());
        mockMvc.perform(post("/api/v1/admin/accounts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "created.admin@example.com",
                                "firstName", "Created",
                                "lastName", "Admin",
                                "password", PASSWORD,
                                "role", "ADMIN"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void adminToken_isBlockedFromCustomerSurface() throws Exception {
        String token = adminToken("blocked.admin@example.com", AdminUser.ROLE_SUPER_ADMIN);
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void anonymous_isRejectedFromProtectedSurface() throws Exception {
        mockMvc.perform(get("/api/v1/admin/metrics"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/users/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void customerRegistration_cannotSelfGrantAdminRoles() throws Exception {
        // Email containing "admin" used to self-grant ADMIN; now CUSTOMER.
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Sneaky",
                                "lastName", "Admin",
                                "email", "admin.regular@example.com",
                                "phone", "0241110004",
                                "password", PASSWORD,
                                "consentAcceptedAt", "2026-12-15T00:00:00Z"))))
                .andExpect(status().isCreated());
        User user = userRepository.findByEmailIgnoreCase("admin.regular@example.com").orElseThrow();
        org.assertj.core.api.Assertions.assertThat(user.getRoles())
                .extracting(Role::getCode)
                .containsExactly("CUSTOMER");
    }
}
