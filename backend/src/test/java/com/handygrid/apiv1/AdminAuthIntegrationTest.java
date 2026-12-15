package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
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
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Separate admin account store contract: admin sign-in issues typ=admin
 * tokens scoped to admin APIs; customer tokens (even users-table ADMIN)
 * no longer open admin endpoints; admin tokens are blocked on customer
 * endpoints (except the ops create-booking allowlist); and
 * self-registration can no longer grant ADMIN.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminAuthIntegrationTest {

    private static final String ADMIN_PASSWORD = "AdminPassword123!";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AdminUserRepository adminUserRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
        adminUserRepository.deleteAll();
    }

    // ------------------------------------------------------------------ login

    @Test
    void adminLogin_successReturnsTokenAndAdminShape() throws Exception {
        AdminUser seeded = seedAdmin("super@handygrid.gh", AdminUser.ROLE_SUPER_ADMIN, AdminUser.STATUS_ACTIVE);

        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", "super@handygrid.gh", "password", ADMIN_PASSWORD))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.expiresInSeconds").value(86400))
                .andExpect(jsonPath("$.admin.id").value(seeded.getPublicId()))
                .andExpect(jsonPath("$.admin.email").value("super@handygrid.gh"))
                .andExpect(jsonPath("$.admin.firstName").value("HandyGrid"))
                .andExpect(jsonPath("$.admin.lastName").value("Admin"))
                .andExpect(jsonPath("$.admin.role").value("SUPER_ADMIN"))
                .andExpect(jsonPath("$.admin.password").doesNotExist())
                .andExpect(jsonPath("$.admin.passwordHash").doesNotExist());
    }

    @Test
    void adminLogin_wrongPasswordAndUnknownEmail_bothGeneric401() throws Exception {
        seedAdmin("super@handygrid.gh", AdminUser.ROLE_SUPER_ADMIN, AdminUser.STATUS_ACTIVE);

        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", "super@handygrid.gh", "password", "WrongPassword1"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.detail").value("Invalid email or password."));

        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", "nobody@handygrid.gh", "password", ADMIN_PASSWORD))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.detail").value("Invalid email or password."));
    }

    @Test
    void adminLogin_suspendedAdmin_gets403NotActive() throws Exception {
        seedAdmin("suspended@handygrid.gh", AdminUser.ROLE_ADMIN, "SUSPENDED");

        mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", "suspended@handygrid.gh", "password", ADMIN_PASSWORD))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"))
                .andExpect(jsonPath("$.detail").value("This admin account is not active."));
    }

    @Test
    void adminMeAndLogout_workAndLogoutRevokesToken() throws Exception {
        seedAdmin("me@handygrid.gh", AdminUser.ROLE_ADMIN, AdminUser.STATUS_ACTIVE);
        String token = adminToken("me@handygrid.gh");

        mockMvc.perform(get("/api/v1/admin/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("me@handygrid.gh"))
                .andExpect(jsonPath("$.role").value("ADMIN"));

        mockMvc.perform(post("/api/v1/admin/auth/logout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/admin/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    // ------------------------------------------------------------- separation

    @Test
    void customerTokenWithUsersTableAdminRole_forbiddenOnAdminMetrics() throws Exception {
        String token = customerToken("legacy-admin@example.com", Set.of("ADMIN"));

        mockMvc.perform(get("/api/v1/admin/metrics")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminToken_metrics200() throws Exception {
        seedAdmin("super@handygrid.gh", AdminUser.ROLE_SUPER_ADMIN, AdminUser.STATUS_ACTIVE);
        String token = adminToken("super@handygrid.gh");

        mockMvc.perform(get("/api/v1/admin/metrics")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalBookings").isNumber())
                .andExpect(jsonPath("$.totalCustomers").isNumber());
    }

    @Test
    void adminToken_onCustomerBookingsEndpoint_passesSeparationFilter() throws Exception {
        // POST /api/v1/customer/bookings is the ops dashboard's
        // create-booking action, so admin tokens are allowlisted there
        // (downstream requireUser decides the outcome; with no users row
        // for the seeded admin this is a downstream 4xx, never the
        // separation filter's FORBIDDEN shape).
        seedAdmin("super@handygrid.gh", AdminUser.ROLE_SUPER_ADMIN, AdminUser.STATUS_ACTIVE);
        String token = adminToken("super@handygrid.gh");

        mockMvc.perform(post("/api/v1/customer/bookings")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().is4xxClientError())
                .andExpect(jsonPath("$.code").value(not("FORBIDDEN")));
    }

    // ------------------------------------------------------------ account CRUD

    @Test
    void createAccount_superAdminCreates_thenDuplicate409AndWeakPassword422() throws Exception {
        seedAdmin("super@handygrid.gh", AdminUser.ROLE_SUPER_ADMIN, AdminUser.STATUS_ACTIVE);
        String token = adminToken("super@handygrid.gh");

        mockMvc.perform(post("/api/v1/admin/accounts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "new-admin@handygrid.gh",
                                "firstName", "New",
                                "lastName", "Admin",
                                "password", "StrongPassword123",
                                "role", "ADMIN"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.email").value("new-admin@handygrid.gh"))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // The created admin can sign in immediately.
        adminToken("new-admin@handygrid.gh", "StrongPassword123");

        mockMvc.perform(post("/api/v1/admin/accounts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "new-admin@handygrid.gh",
                                "firstName", "Dup",
                                "lastName", "Admin",
                                "password", "StrongPassword123",
                                "role", "ADMIN"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"))
                .andExpect(jsonPath("$.detail").value("An account with this email address already exists."));

        mockMvc.perform(post("/api/v1/admin/accounts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "weak@handygrid.gh",
                                "firstName", "Weak",
                                "lastName", "Admin",
                                "password", "short",
                                "role", "ADMIN"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("password"));
    }

    @Test
    void createAccount_plainAdminToken_gets403() throws Exception {
        seedAdmin("plain@handygrid.gh", AdminUser.ROLE_ADMIN, AdminUser.STATUS_ACTIVE);
        String token = adminToken("plain@handygrid.gh");

        mockMvc.perform(post("/api/v1/admin/accounts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "another@handygrid.gh",
                                "firstName", "Another",
                                "lastName", "Admin",
                                "password", "StrongPassword123",
                                "role", "ADMIN"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void listAccounts_superAdminSeesAdminsArray() throws Exception {
        seedAdmin("super@handygrid.gh", AdminUser.ROLE_SUPER_ADMIN, AdminUser.STATUS_ACTIVE);
        seedAdmin("plain@handygrid.gh", AdminUser.ROLE_ADMIN, AdminUser.STATUS_ACTIVE);
        String token = adminToken("super@handygrid.gh");

        mockMvc.perform(get("/api/v1/admin/accounts")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.admins.length()").value(2))
                .andExpect(jsonPath("$.admins[0].password").doesNotExist());
    }

    // ---------------------------------------------------- registration closed

    @Test
    void register_emailContainingAdmin_grantsCustomerOnly() throws Exception {
        // Legacy register drives AuthService directly (the v1 register also
        // sends a verification OTP, which needs a mail channel tests lack);
        // the removed email-contains-"admin" rule lived in AuthService.
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Adam Adminson",
                                "email", "admin.person@example.com",
                                "password", "StrongPassword123"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.user.role").value("customer"));

        User user = userRepository.findByEmailIgnoreCase("admin.person@example.com").orElseThrow();
        assertThat(roleCodesOf(user)).containsExactly("CUSTOMER");
    }

    @Test
    void register_requestedAdminRole_grantsCustomerOnly() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Legacy Role",
                                "email", "legacy.role@example.com",
                                "password", "StrongPassword123",
                                "role", "ADMIN"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.user.role").value("customer"));

        User user = userRepository.findByEmailIgnoreCase("legacy.role@example.com").orElseThrow();
        assertThat(roleCodesOf(user)).containsExactly("CUSTOMER");
    }

    // ---------------------------------------------------------------- helpers

    private AdminUser seedAdmin(String email, String role, String status) {
        AdminUser admin = new AdminUser();
        admin.setPublicId(UUID.randomUUID().toString());
        admin.setEmail(email);
        admin.setFirstName("HandyGrid");
        admin.setLastName("Admin");
        admin.setRole(role);
        admin.setStatus(status);
        admin.setEmailVerifiedAt(LocalDateTime.now());
        admin.setPasswordHash(passwordEncoder.encode(ADMIN_PASSWORD));
        return adminUserRepository.save(admin);
    }

    private String adminToken(String email) throws Exception {
        return adminToken(email, ADMIN_PASSWORD);
    }

    private String adminToken(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode token = objectMapper.readTree(result.getResponse().getContentAsString()).path("accessToken");
        assertThat(token.asText()).isNotBlank();
        return token.asText();
    }

    private String customerToken(String email, Set<String> roleCodes) throws Exception {
        User user = new User();
        user.setPublicId(UUID.randomUUID().toString());
        user.setEmail(email);
        user.setFirstName("Legacy");
        user.setLastName("Admin");
        user.setAccountStatus("ACTIVE");
        user.setEmailVerifiedAt(LocalDateTime.now());
        user.setPasswordHash(passwordEncoder.encode("StrongPassword123"));
        Set<Role> roles = new HashSet<>();
        for (String code : roleCodes) {
            roles.add(roleRepository.findByCodeIgnoreCase(code).orElseThrow());
        }
        user.setRoles(roles);
        userRepository.save(user);

        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("identifier", email, "password", "StrongPassword123"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("accessToken").asText();
    }

    private Set<String> roleCodesOf(User user) {
        return user.getRoles().stream().map(Role::getCode).collect(Collectors.toSet());
    }
}
