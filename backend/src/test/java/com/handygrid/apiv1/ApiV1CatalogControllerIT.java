package com.handygrid.apiv1;

import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Contract for the public service detail payload: provider details, rating
 * summary and provider user id come from the real provider profile so the
 * redesigned public detail page can render real data and load reviews.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiV1CatalogControllerIT {

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private UserRepository userRepository;
    @Autowired private ProviderRepository providerRepository;
    @Autowired private ServiceRepository serviceRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        ensureCategoriesTable();
        cleanDatabase();
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    private void ensureCategoriesTable() {
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS categories (
                  id INT AUTO_INCREMENT PRIMARY KEY,
                  parent_id INT NULL,
                  name VARCHAR(100) NOT NULL,
                  slug VARCHAR(190) NOT NULL UNIQUE,
                  description VARCHAR(255) NULL,
                  icon_url VARCHAR(500) NULL,
                  is_active BOOLEAN NOT NULL DEFAULT TRUE,
                  display_order INT NOT NULL DEFAULT 0
                )
                """);
    }

    private void cleanDatabase() {
        serviceRepository.deleteAll();
        providerRepository.deleteAll();
        userSessionRepository.deleteAll();
        userRepository.deleteAll();
        jdbcTemplate.update("DELETE FROM categories");
    }

    @Test
    void serviceDetailReturnsRealProviderProfileAndReviewFields() throws Exception {
        // Seed an unrelated user first so provider profile ids and user ids
        // cannot accidentally line up and hide a providerUserId mix-up.
        saveUser("catalog.other@example.com", "Other", "Person", "Accra");
        User providerUser = saveUser("catalog.provider@example.com", "Ama", "Repairs", "Sekondi");
        ProviderProfile profile = new ProviderProfile();
        profile.setUserId(providerUser.getId());
        profile.setDisplayName("Ama Repairs");
        profile.setProviderType("BUSINESS");
        profile.setHeadline("Same-day plumbing");
        profile.setBiography("Trusted local team");
        profile.setBusinessName("Ama Repairs Ltd");
        profile.setYearsExperience(8);
        profile.setAverageRating(new BigDecimal("4.75"));
        profile.setTotalReviews(12);
        profile.setCompletedJobs(40);
        profile.setVerificationStatus("APPROVED");
        profile.setProfileVisibility("PUBLIC");
        profile = providerRepository.save(profile);
        assertThat(profile.getId()).isNotEqualTo(providerUser.getId());

        int categoryId = createCategory("home-services", "Home services");
        savePublishedService(profile.getId(), categoryId, "leak-repair", "Leak repair");

        mockMvc.perform(get("/api/v1/services/leak-repair"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.providerName").value("Ama Repairs"))
                .andExpect(jsonPath("$.providerUserId").value(providerUser.getId()))
                .andExpect(jsonPath("$.providerType").value("BUSINESS"))
                .andExpect(jsonPath("$.providerHeadline").value("Same-day plumbing"))
                .andExpect(jsonPath("$.providerBiography").value("Trusted local team"))
                .andExpect(jsonPath("$.providerBusinessName").value("Ama Repairs Ltd"))
                .andExpect(jsonPath("$.providerYearsExperience").value(8))
                .andExpect(jsonPath("$.providerCompletedJobs").value(40))
                .andExpect(jsonPath("$.location").value("Sekondi"))
                .andExpect(jsonPath("$.rating").value(4.75))
                .andExpect(jsonPath("$.reviewCount").value(12));
    }

    @Test
    void serviceDetailWithNoReviewsReturnsNullRatingAndZeroCount() throws Exception {
        User providerUser = saveUser("catalog.new.provider@example.com", "Kojo", "New");
        ProviderProfile profile = new ProviderProfile();
        profile.setUserId(providerUser.getId());
        profile.setDisplayName("Kojo New");
        profile.setAverageRating(BigDecimal.ZERO);
        profile.setTotalReviews(0);
        profile = providerRepository.save(profile);

        int categoryId = createCategory("cleaning", "Cleaning");
        savePublishedService(profile.getId(), categoryId, "new-clean", "New clean");

        mockMvc.perform(get("/api/v1/services/new-clean"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.providerUserId").value(providerUser.getId()))
                .andExpect(jsonPath("$.rating").doesNotExist())
                .andExpect(jsonPath("$.reviewCount").value(0));
    }

    @Test
    void serviceWithoutProviderProfileUsesNeutralFallbackAndDoesNotLeakAnUnrelatedUser() throws Exception {
        // services.provider_id references provider_profiles.id, never users.id.
        // Even if stale data points at a number that matches an existing user,
        // the public response must not expose that unrelated user's details.
        User unrelated = saveUser("catalog.unrelated@example.com", "Unrelated", "Person", "Kumasi");
        int categoryId = createCategory("plumbing", "Plumbing");
        savePublishedService(unrelated.getId(), categoryId, "orphan-service", "Orphan service");

        mockMvc.perform(get("/api/v1/services/orphan-service"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.providerName").value("HandyGrid Provider"))
                .andExpect(jsonPath("$.providerType").value("INDIVIDUAL"))
                .andExpect(jsonPath("$.location").value("Ghana"))
                .andExpect(jsonPath("$.providerUserId").doesNotExist())
                .andExpect(jsonPath("$.providerHeadline").doesNotExist())
                .andExpect(jsonPath("$.rating").doesNotExist())
                .andExpect(jsonPath("$.reviewCount").value(0));
    }

    private User saveUser(String email, String firstName, String lastName) {
        return saveUser(email, firstName, lastName, "Takoradi");
    }

    private User saveUser(String email, String firstName, String lastName, String locality) {
        User user = new User();
        user.setPublicId(UUID.randomUUID().toString());
        user.setEmail(email);
        user.setPhoneNumber("+23354" + Math.abs(email.hashCode() % 10000000));
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setLocality(locality);
        user.setPasswordHash(passwordEncoder.encode("StrongPassword123"));
        user.setAccountStatus("ACTIVE");
        user.setEmailVerifiedAt(java.time.LocalDateTime.now());
        return userRepository.save(user);
    }

    private int createCategory(String slug, String name) {
        jdbcTemplate.update(
                "INSERT INTO categories (name, slug, description, is_active, display_order) VALUES (?, ?, ?, TRUE, 0)",
                name, slug, name);
        Integer id = jdbcTemplate.queryForObject(
                "SELECT id FROM categories WHERE slug = ?", Integer.class, slug);
        return id == null ? 0 : id;
    }

    private void savePublishedService(Integer providerId, Integer categoryId, String slug, String title) {
        ServiceListing service = new ServiceListing();
        service.setProviderId(providerId);
        service.setCategoryId(categoryId);
        service.setTitle(title);
        service.setSlug(slug);
        service.setDescription("Service description for " + title);
        service.setServiceMode("CUSTOMER_LOCATION");
        service.setPricingType("FIXED");
        service.setBasePrice(new BigDecimal("120.00"));
        service.setCurrency("GHS");
        service.setEstimatedDurationMinutes(60);
        service.setInstantBookingEnabled(Boolean.TRUE);
        service.setStatus("PUBLISHED");
        serviceRepository.save(service);
    }
}
