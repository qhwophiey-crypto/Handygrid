package com.handygrid.apiv1;

import com.handygrid.location.LocationManagementService;
import com.handygrid.location.dto.GeographyResponse;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Frontend-facing public catalog under /api/v1 (categories, service search,
 * service detail), matching frontend/src/services/catalogService.js and the
 * item shape the discovery UI renders (see frontend/src/data/sampleListings.js).
 * Categories have no JPA entity yet, so they are read with JDBC; listings come
 * from the real services table (PUBLISHED only).
 */
@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
public class ApiV1CatalogController {

    private record CategoryRow(Integer id, String name, String slug) {
    }

    private final JdbcTemplate jdbcTemplate;
    private final ServiceRepository serviceRepository;
    private final UserRepository userRepository;
    private final ProviderRepository providerRepository;
    private final LocationManagementService locationService;

    public ApiV1CatalogController(
            JdbcTemplate jdbcTemplate,
            ServiceRepository serviceRepository,
            UserRepository userRepository,
            ProviderRepository providerRepository,
            LocationManagementService locationService) {
        this.jdbcTemplate = jdbcTemplate;
        this.serviceRepository = serviceRepository;
        this.userRepository = userRepository;
        this.providerRepository = providerRepository;
        this.locationService = locationService;
    }

    @GetMapping("/regions")
    public List<Map<String, Object>> regions() {
        return locationService.regions().stream().map(ApiV1CatalogController::geographyMap).toList();
    }

    @GetMapping("/regions/{id}/cities")
    public List<Map<String, Object>> cities(@PathVariable String id) {
        List<GeographyResponse> cities = locationService.cities(parseRegionId(id));
        if (cities.isEmpty()) {
            throw ApiV1Exception.notFound("Region not found.");
        }
        return cities.stream().map(ApiV1CatalogController::geographyMap).toList();
    }

    @GetMapping("/categories")
    public List<Map<String, Object>> categories() {
        return jdbcTemplate.query(
                "SELECT id, name, slug, description, icon_url FROM categories "
                        + "WHERE is_active = TRUE ORDER BY display_order ASC, id ASC",
                (rs, rowNum) -> {
                    Map<String, Object> out = new LinkedHashMap<>();
                    String name = rs.getString("name");
                    out.put("id", rs.getInt("id"));
                    out.put("slug", rs.getString("slug"));
                    out.put("name", name);
                    out.put("shortName", name);
                    out.put("icon", null);
                    out.put("image", rs.getString("icon_url"));
                    out.put("imageAlt", "");
                    out.put("description", rs.getString("description"));
                    out.put("examples", List.of());
                    return out;
                });
    }

    @GetMapping("/search/services")
    public Map<String, Object> searchServices(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String pricing,
            @RequestParam(required = false) String booking,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int pageSize) {
        Map<Integer, CategoryRow> categories = loadCategories();
        Map<Integer, Optional<User>> providers = new HashMap<>();
        List<Map<String, Object>> items = serviceRepository.findByStatus("PUBLISHED").stream()
                .map(s -> toItem(s, categories, providers))
                .filter(item -> matches(item, q, location, category, type, pricing, booking, categories))
                .sorted(comparatorFor(sort))
                .toList();

        int safePage = Math.max(1, page);
        int safePageSize = Math.min(50, Math.max(1, pageSize));
        int from = Math.min(items.size(), (safePage - 1) * safePageSize);
        int to = Math.min(items.size(), from + safePageSize);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items.subList(from, to));
        out.put("total", items.size());
        out.put("page", safePage);
        out.put("pageSize", safePageSize);
        return out;
    }

    @GetMapping("/services/{slug}")
    public Map<String, Object> serviceBySlug(@PathVariable String slug) {
        ServiceListing service = serviceRepository.findBySlugAndStatus(slug, "PUBLISHED")
                .orElseThrow(() -> new ApiV1Exception(HttpStatus.NOT_FOUND, "NOT_FOUND", "Service not found."));
        return toItem(service, loadCategories(), new HashMap<>());
    }

    // ----------------------------------------------------------------- helpers

    private Map<Integer, CategoryRow> loadCategories() {
        Map<Integer, CategoryRow> byId = new HashMap<>();
        jdbcTemplate.query(
                "SELECT id, name, slug FROM categories",
                (rs, rowNum) -> new CategoryRow(rs.getInt("id"), rs.getString("name"), rs.getString("slug")))
                .forEach(c -> byId.put(c.id(), c));
        return byId;
    }

    private Map<String, Object> toItem(
            ServiceListing s, Map<Integer, CategoryRow> categories, Map<Integer, Optional<User>> providers) {
        CategoryRow category = s.getCategoryId() == null ? null : categories.get(s.getCategoryId());
        // ServiceListing.providerId is a provider_profiles id; resolve the
        // profile first, then its owning user for name/locality.
        ProviderProfile profile = s.getProviderId() == null ? null
                : providerRepository.findById(s.getProviderId()).orElse(null);
        Integer providerUserId = profile == null || profile.getUserId() == null
                ? s.getProviderId()
                : profile.getUserId();
        User provider = null;
        if (providerUserId != null) {
            Optional<User> found = providers.computeIfAbsent(providerUserId, id -> {
                try {
                    return userRepository.findById(id);
                } catch (RuntimeException ex) {
                    return Optional.empty();
                }
            });
            provider = found.orElse(null);
        }
        String providerName = "HandyGrid Provider";
        String locationName = "Ghana";
        if (profile != null && StringUtils.hasText(profile.getDisplayName())) {
            providerName = profile.getDisplayName();
        } else if (provider != null && StringUtils.hasText(provider.getFullName())) {
            providerName = provider.getFullName();
        }
        if (provider != null && StringUtils.hasText(provider.getLocality())) {
            locationName = provider.getLocality();
        }
        String providerType = profile != null && StringUtils.hasText(profile.getProviderType())
                ? profile.getProviderType()
                : "INDIVIDUAL";
        Integer reviewCount = profile != null && profile.getTotalReviews() != null
                ? profile.getTotalReviews()
                : 0;
        Object rating = reviewCount > 0 && profile != null ? profile.getAverageRating() : null;

        Map<String, Object> pricing = new LinkedHashMap<>();
        if (s.getBasePrice() == null) {
            pricing.put("type", "QUOTE_REQUIRED");
        } else {
            pricing.put("type", "FIXED");
            pricing.put("amount", s.getBasePrice());
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(s.getId()));
        out.put("slug", s.getSlug());
        out.put("categorySlug", category == null ? "" : category.slug());
        out.put("title", s.getTitle());
        out.put("providerName", providerName);
        out.put("providerUserId", profile == null ? null : profile.getUserId());
        out.put("providerType", providerType);
        out.put("providerHeadline", profile == null ? null : profile.getHeadline());
        out.put("providerBiography", profile == null ? null : profile.getBiography());
        out.put("providerBusinessName", profile == null ? null : profile.getBusinessName());
        out.put("providerYearsExperience", profile == null ? null : profile.getYearsExperience());
        out.put("providerCompletedJobs", profile == null ? null : profile.getCompletedJobs());
        out.put("location", locationName);
        out.put("area", "");
        out.put("summary", summarize(s.getDescription()));
        out.put("description", s.getDescription());
        out.put("included", List.of());
        out.put("pricing", pricing);
        out.put("bookingType", Boolean.TRUE.equals(s.getInstantBookingEnabled()) ? "INSTANT" : "REQUEST");
        out.put("rating", rating);
        out.put("reviewCount", reviewCount);
        out.put("rank", s.getId());
        return out;
    }

    private boolean matches(
            Map<String, Object> item, String q, String location, String category,
            String type, String pricing, String booking, Map<Integer, CategoryRow> categories) {
        if (StringUtils.hasText(category) && !category.equals(item.get("categorySlug"))) {
            return false;
        }
        if (StringUtils.hasText(type) && !type.equals(item.get("providerType"))) {
            return false;
        }
        if (StringUtils.hasText(booking) && !booking.equals(item.get("bookingType"))) {
            return false;
        }
        if (StringUtils.hasText(pricing)) {
            Object pricingType = ((Map<?, ?>) item.get("pricing")).get("type");
            if (!pricing.equals(pricingType)) {
                return false;
            }
        }
        if (StringUtils.hasText(location)) {
            String haystack = (item.get("location") + " " + item.get("area")).toLowerCase(Locale.ROOT);
            if (!haystack.contains(location.trim().toLowerCase(Locale.ROOT))) {
                return false;
            }
        }
        if (StringUtils.hasText(q)) {
            String categoryName = categories.values().stream()
                    .filter(c -> c.slug().equals(item.get("categorySlug")))
                    .findFirst()
                    .map(CategoryRow::name)
                    .orElse("");
            String haystack = (item.get("title") + " " + item.get("summary") + " " + item.get("providerName")
                    + " " + categoryName).toLowerCase(Locale.ROOT);
            for (String word : q.trim().toLowerCase(Locale.ROOT).split("\\s+")) {
                if (!word.isEmpty() && !haystack.contains(word)) {
                    return false;
                }
            }
        }
        return true;
    }

    private Comparator<Map<String, Object>> comparatorFor(String sort) {
        if ("price-asc".equals(sort)) {
            return Comparator.comparingDouble(this::priceValue);
        }
        if ("price-desc".equals(sort)) {
            // Highest price first, but quote-required listings (+infinity) stay last.
            return (a, b) -> {
                double pa = priceValue(a);
                double pb = priceValue(b);
                boolean aInf = Double.isInfinite(pa);
                boolean bInf = Double.isInfinite(pb);
                if (aInf != bInf) {
                    return aInf ? 1 : -1;
                }
                return Double.compare(pb, pa);
            };
        }
        if ("rating".equals(sort)) {
            return Comparator.comparing(
                    (Map<String, Object> i) -> i.get("rating") == null ? -1.0d : ((Number) i.get("rating")).doubleValue(),
                    Comparator.reverseOrder());
        }
        if ("title".equals(sort)) {
            return Comparator.comparing(i -> String.valueOf(i.get("title")));
        }
        return Comparator.comparing(i -> ((Number) i.get("rank")).intValue());
    }

    private double priceValue(Map<String, Object> item) {
        Object amount = ((Map<?, ?>) item.get("pricing")).get("amount");
        return amount instanceof BigDecimal bd ? bd.doubleValue() : Double.POSITIVE_INFINITY;
    }

    private Integer parseRegionId(String id) {
        try {
            return Integer.parseInt(id);
        } catch (NumberFormatException ex) {
            throw ApiV1Exception.notFound("Region not found.");
        }
    }

    private static Map<String, Object> geographyMap(GeographyResponse g) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(g.id()));
        out.put("name", g.name());
        return out;
    }

    private String summarize(String description) {
        if (description == null) {
            return "";
        }
        return description.length() <= 160 ? description : description.substring(0, 160).trim() + "…";
    }
}
