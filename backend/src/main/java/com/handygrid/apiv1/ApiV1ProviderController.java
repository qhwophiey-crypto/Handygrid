package com.handygrid.apiv1;

import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Provider self-service under /api/v1/providers/me: profile upsert for
 * PROVIDER accounts and service listing creation/publish. Publishing here
 * is a direct transition used by the test/lite flow; the full review
 * workflow (documents, admin approval) remains the old ProviderController
 * surface owned by Member 7.
 */
@RestController
@RequestMapping("/api/v1/providers/me")
@Transactional
public class ApiV1ProviderController {

    public record ProfileBody(String displayName, String businessName, String headline,
                              String biography, String providerType, Integer yearsExperience) {
    }

    public record ServiceBody(Integer categoryId, String categorySlug, String title, String description,
                              BigDecimal basePrice, String currency, String serviceMode,
                              Integer estimatedDurationMinutes, Boolean instantBookingEnabled) {
    }

    private final UserRepository userRepository;
    private final ProviderRepository providerRepository;
    private final ServiceRepository serviceRepository;
    private final JdbcTemplate jdbcTemplate;

    public ApiV1ProviderController(
            UserRepository userRepository,
            ProviderRepository providerRepository,
            ServiceRepository serviceRepository,
            JdbcTemplate jdbcTemplate) {
        this.userRepository = userRepository;
        this.providerRepository = providerRepository;
        this.serviceRepository = serviceRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostMapping("/profile")
    public Map<String, Object> upsertProfile(@RequestBody ProfileBody body, Authentication authentication) {
        User user = requireProvider(authentication);
        ProviderProfile profile = providerRepository.findByUserId(user.getId()).orElseGet(() -> {
            ProviderProfile created = new ProviderProfile();
            created.setUserId(user.getId());
            return created;
        });
        if (body != null) {
            if (body.displayName() != null && !body.displayName().isBlank()) profile.setDisplayName(body.displayName().trim());
            if (body.businessName() != null) profile.setBusinessName(body.businessName().trim());
            if (body.headline() != null) profile.setHeadline(body.headline().trim());
            if (body.biography() != null) profile.setBiography(body.biography());
            if (body.providerType() != null && !body.providerType().isBlank()) profile.setProviderType(body.providerType().trim());
            if (body.yearsExperience() != null) profile.setYearsExperience(body.yearsExperience());
        }
        if (profile.getDisplayName() == null || profile.getDisplayName().isBlank()) {
            profile.setDisplayName(user.getFullName() != null && !user.getFullName().isBlank()
                    ? user.getFullName() : user.getEmail());
        }
        return profileMap(providerRepository.save(profile));
    }

    @GetMapping("/profile")
    public Map<String, Object> profile(Authentication authentication) {
        User user = requireProvider(authentication);
        ProviderProfile profile = providerRepository.findByUserId(user.getId())
                .orElseThrow(() -> ApiV1Exception.notFound("Provider profile not found."));
        return profileMap(profile);
    }

    @PostMapping("/services")
    public Map<String, Object> createService(@RequestBody ServiceBody body, Authentication authentication) {
        User user = requireProvider(authentication);
        ProviderProfile profile = providerRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ApiV1Exception(HttpStatus.CONFLICT, "PROFILE_REQUIRED",
                        "Create your provider profile first."));
        Integer categoryId = resolveCategoryId(body);
        if (body == null || body.title() == null || body.title().isBlank()) {
            throw ApiV1Exception.validationField("title", "Give your service a title.");
        }
        ServiceListing service = new ServiceListing();
        service.setProviderId(profile.getId());
        service.setCategoryId(categoryId);
        service.setTitle(body.title().trim());
        service.setSlug(uniqueSlug(slugify(body.title())));
        service.setDescription(body.description() == null ? "" : body.description());
        if (body.basePrice() != null) service.setBasePrice(body.basePrice());
        if (body.currency() != null && !body.currency().isBlank()) service.setCurrency(body.currency().trim());
        if (body.serviceMode() != null && !body.serviceMode().isBlank()) service.setServiceMode(body.serviceMode().trim());
        if (body.estimatedDurationMinutes() != null) service.setEstimatedDurationMinutes(body.estimatedDurationMinutes());
        if (body.instantBookingEnabled() != null) service.setInstantBookingEnabled(body.instantBookingEnabled());
        service.setStatus("DRAFT");
        return serviceMap(serviceRepository.save(service));
    }

    @GetMapping("/services")
    public List<Map<String, Object>> services(Authentication authentication) {
        User user = requireProvider(authentication);
        return providerRepository.findByUserId(user.getId())
                .map(profile -> serviceRepository.findByProviderId(profile.getId()).stream()
                        .map(ApiV1ProviderController::serviceMap).toList())
                .orElse(List.of());
    }

    @PostMapping("/services/{id}/publish")
    public Map<String, Object> publish(@PathVariable String id, Authentication authentication) {
        User user = requireProvider(authentication);
        ProviderProfile profile = providerRepository.findByUserId(user.getId())
                .orElseThrow(() -> ApiV1Exception.notFound("Provider profile not found."));
        ServiceListing service = serviceRepository.findById(parseId(id))
                .filter(s -> profile.getId().equals(s.getProviderId()))
                .orElseThrow(() -> ApiV1Exception.notFound("Service not found."));
        service.setStatus("PUBLISHED");
        return serviceMap(serviceRepository.save(service));
    }

    private Integer resolveCategoryId(ServiceBody body) {
        if (body != null && body.categoryId() != null) return body.categoryId();
        String slug = body == null ? null : body.categorySlug();
        if (slug == null || slug.isBlank()) {
            throw ApiV1Exception.validationField("categorySlug", "Choose a category.");
        }
        return jdbcTemplate.query("SELECT id FROM categories WHERE slug = ?",
                (rs, rowNum) -> rs.getInt(1), slug.trim()).stream().findFirst()
                .orElseThrow(() -> ApiV1Exception.validationField("categorySlug", "Choose a valid category."));
    }

    private String uniqueSlug(String base) {
        String slug = base.isBlank() ? "service" : base;
        String candidate = slug;
        int suffix = 2;
        while (serviceRepository.existsBySlug(candidate)) {
            candidate = slug + "-" + suffix++;
        }
        return candidate;
    }

    private static String slugify(String value) {
        return value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
    }

    private static int parseId(String id) {
        try {
            return Integer.parseInt(id);
        } catch (RuntimeException ex) {
            throw ApiV1Exception.notFound("Service not found.");
        }
    }

    private User requireProvider(Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        boolean provider = user.getRoles() != null && user.getRoles().stream()
                .anyMatch(role -> "PROVIDER".equalsIgnoreCase(role.getCode()));
        if (!provider) {
            throw new ApiV1Exception(HttpStatus.FORBIDDEN, "FORBIDDEN", "A provider account is required.");
        }
        return user;
    }

    private static Map<String, Object> profileMap(ProviderProfile profile) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(profile.getId()));
        out.put("userId", profile.getUserId());
        out.put("displayName", profile.getDisplayName());
        out.put("businessName", profile.getBusinessName());
        out.put("headline", profile.getHeadline());
        out.put("biography", profile.getBiography());
        out.put("providerType", profile.getProviderType());
        out.put("yearsExperience", profile.getYearsExperience());
        out.put("verificationStatus", profile.getVerificationStatus());
        out.put("profileVisibility", profile.getProfileVisibility());
        out.put("averageRating", profile.getAverageRating());
        out.put("completedJobs", profile.getCompletedJobs());
        return out;
    }

    private static Map<String, Object> serviceMap(ServiceListing service) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(service.getId()));
        out.put("providerId", service.getProviderId());
        out.put("categoryId", service.getCategoryId());
        out.put("title", service.getTitle());
        out.put("slug", service.getSlug());
        out.put("description", service.getDescription());
        out.put("status", service.getStatus());
        out.put("basePrice", service.getBasePrice());
        out.put("currency", service.getCurrency());
        out.put("serviceMode", service.getServiceMode());
        out.put("pricingType", service.getPricingType());
        out.put("estimatedDurationMinutes", service.getEstimatedDurationMinutes());
        out.put("instantBookingEnabled", service.getInstantBookingEnabled());
        return out;
    }
}
