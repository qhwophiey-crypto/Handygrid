package com.handygrid.config;

import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
import com.handygrid.location.CityRepository;
import com.handygrid.location.RegionRepository;
import com.handygrid.location.entity.City;
import com.handygrid.location.entity.Region;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.ServiceRepository;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.user.RoleRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Owner: Member 1 (Foundation) & Member 6 (Auth)
 * Purpose: Seeds baseline roles (CUSTOMER, PROVIDER, ADMIN, SUPER_ADMIN) and the
 * bootstrap SUPER_ADMIN in the separate admin_users store on startup. The
 * users table no longer receives an admin account.
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final RegionRepository regionRepository;
    private final CityRepository cityRepository;
    private final ServiceRepository serviceRepository;
    private final ProviderRepository providerRepository;
    private final JdbcTemplate jdbcTemplate;
    private final boolean demoSeedEnabled;
    private final String defaultAdminEmail;
    private final String defaultAdminPassword;

    public DataInitializer(
            RoleRepository roleRepository,
            UserRepository userRepository,
            AdminUserRepository adminUserRepository,
            PasswordEncoder passwordEncoder,
            RegionRepository regionRepository,
            CityRepository cityRepository,
            ServiceRepository serviceRepository,
            ProviderRepository providerRepository,
            JdbcTemplate jdbcTemplate,
            @Value("${app.demo-seed.enabled:false}") boolean demoSeedEnabled,
            @Value("${app.admin.email:admin@handygrid.gh}") String defaultAdminEmail,
            @Value("${app.admin.password:AdminPassword123}") String defaultAdminPassword
    ) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.regionRepository = regionRepository;
        this.cityRepository = cityRepository;
        this.serviceRepository = serviceRepository;
        this.providerRepository = providerRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.demoSeedEnabled = demoSeedEnabled;
        this.defaultAdminEmail = defaultAdminEmail;
        this.defaultAdminPassword = defaultAdminPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        ensureRole("CUSTOMER", "Customer", "Books and pays for services");
        ensureRole("PROVIDER", "Provider", "Lists and fulfils services");
        ensureRole("ADMIN", "Administrator", "Manages platform operations");
        ensureRole("SUPER_ADMIN", "Super Administrator", "Manages platform-wide settings and administrators");

        seedDefaultAdminUser();

        if (demoSeedEnabled) {
            // Local-demo data only (enabled by the `local` profile): geography,
            // categories and a demo provider with published listings so the
            // frontend catalog/address flows are visible on an empty database.
            seedSafely("geography", this::seedGeography);
            seedSafely("categories", this::seedCategories);
            seedSafely("demo provider/services", this::seedDemoProviderAndServices);
        }
    }

    /**
     * Seeds the bootstrap SUPER_ADMIN into the separate admin_users store
     * (never the users table). Trusted seed account: its mailbox may not
     * exist, so it is marked email-verified on creation and backfilled when a
     * pre-existing unverified seed admin is found.
     */
    private void seedDefaultAdminUser() {
        if (!adminUserRepository.existsByEmailIgnoreCase(defaultAdminEmail)) {
            AdminUser admin = new AdminUser();
            admin.setPublicId(UUID.randomUUID().toString());
            admin.setEmail(defaultAdminEmail.trim().toLowerCase());
            admin.setFirstName("HandyGrid");
            admin.setLastName("Admin");
            admin.setRole(AdminUser.ROLE_SUPER_ADMIN);
            admin.setStatus(AdminUser.STATUS_ACTIVE);
            admin.setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
            admin.setPasswordHash(passwordEncoder.encode(defaultAdminPassword));
            adminUserRepository.save(admin);
        } else {
            adminUserRepository.findByEmailIgnoreCase(defaultAdminEmail).ifPresent(existingAdmin -> {
                if (existingAdmin.getEmailVerifiedAt() == null) {
                    existingAdmin.setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
                    adminUserRepository.save(existingAdmin);
                }
            });
        }
    }

    private void seedGeography() {
        String[][] data = {
            {"GA", "Greater Accra", "Accra", "Tema"},
            {"AS", "Ashanti", "Kumasi", "Obuasi"},
            {"WR", "Western", "Takoradi", "Sekondi"},
            {"WN", "Western North", "Sefwi Wiawso", "Bibiani"},
            {"CT", "Central", "Cape Coast", "Winneba"},
            {"ET", "Eastern", "Koforidua", "Nkawkaw"},
            {"VT", "Volta", "Ho", "Hohoe"},
            {"OT", "Oti", "Dambai", "Kete Krachi"},
            {"BO", "Bono", "Sunyani", "Berekum"},
            {"BE", "Bono East", "Techiman", "Kintampo"},
            {"AF", "Ahafo", "Goaso", "Bechem"},
            {"NO", "Northern", "Tamale", "Yendi"},
            {"NE", "North East", "Nalerigu", "Walewale"},
            {"SV", "Savannah", "Damongo", "Salaga"},
            {"UE", "Upper East", "Bolgatanga", "Navrongo"},
            {"UW", "Upper West", "Wa", "Jirapa"},
        };
        for (String[] row : data) {
            Region region = regionRepository.findByNameIgnoreCase(row[1]).orElse(null);
            if (region == null) {
                if (regionRepository.existsByCodeIgnoreCase(row[0])) {
                    continue;
                }
                region = new Region();
                region.setCode(row[0]);
                region.setName(row[1]);
                region.setActive(true);
                region = regionRepository.save(region);
            }
            for (int i = 2; i < row.length; i++) {
                String cityName = row[i];
                if (cityRepository.findByNameIgnoreCaseAndRegionId(cityName, region.getId()).isEmpty()) {
                    City city = new City();
                    city.setRegion(region);
                    city.setCode(slugify(cityName));
                    city.setName(cityName);
                    city.setActive(true);
                    cityRepository.save(city);
                }
            }
        }
    }

    private void seedSafely(String label, Runnable step) {
        try {
            step.run();
        } catch (RuntimeException ex) {
            log.warn("Demo seeding [{}] skipped: {}", label, ex.getMessage());
        }
    }

    private void seedCategories() {
        // The categories table is created by Flyway V3 on MySQL, but the local
        // (H2, Flyway-off) profile has no JPA entity for it — create it if missing.
        // On PostgreSQL (Neon profile) the table comes from the Flyway
        // migration-postgres chain and the DDL below is MySQL dialect
        // (AUTO_INCREMENT), so skip it entirely: PostgreSQL aborts the whole
        // transaction on a failed statement, which try/catch cannot contain.
        // Detection uses connection metadata (database product name), which is
        // a read-only inspection and cannot poison the transaction.
        if (!isPostgres()) {
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS categories ("
                            + "id INT AUTO_INCREMENT PRIMARY KEY, "
                            + "parent_id INT NULL, "
                            + "name VARCHAR(100) NOT NULL, "
                            + "slug VARCHAR(190) NOT NULL UNIQUE, "
                            + "description VARCHAR(255) NULL, "
                            + "icon_url VARCHAR(500) NULL, "
                            + "is_active BOOLEAN NOT NULL DEFAULT TRUE, "
                            + "display_order INT NOT NULL DEFAULT 0)");
        }
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM categories", Integer.class);
        if (count != null && count > 0) {
            return;
        }
        String[][] rows = {
            {"Photography and videography", "photography-videography", "Photographers and videographers for weddings, events, portraits and promotional content."},
            {"Graphic design and branding", "graphic-design-branding", "Designers for logos, brand identities, flyers and packaging."},
            {"Plumbing and electrical", "plumbing-electrical", "Plumbers and electricians for repairs, installations and maintenance."},
            {"Hair, barbering and makeup", "hair-barbering-makeup", "Hairdressers, barbers and makeup artists for everyday and occasion styling."},
            {"Event planning", "event-planning", "Planners and coordinators for weddings, funerals and corporate events."},
            {"Cleaning and home maintenance", "cleaning-home-maintenance", "Cleaning, repairs and home maintenance services."},
        };
        for (int i = 0; i < rows.length; i++) {
            jdbcTemplate.update(
                    "INSERT INTO categories (name, slug, description, icon_url, is_active, display_order) VALUES (?, ?, ?, NULL, TRUE, ?)",
                    rows[i][0], rows[i][1], rows[i][2], i + 1);
        }
    }

    private void seedDemoProviderAndServices() {
        if (serviceRepository.count() > 0) {
            return;
        }
        Role providerRole = ensureRole("PROVIDER", "Provider", "Lists and fulfils services");
        User provider = userRepository.findByEmailIgnoreCase("provider@handygrid.gh").orElse(null);
        if (provider == null) {
            provider = new User();
            provider.setPublicId(UUID.randomUUID().toString());
            provider.setEmail("provider@handygrid.gh");
            provider.setPhoneNumber("+233241234567");
            provider.setFirstName("Demo");
            provider.setLastName("Provider");
            provider.setLocality("Takoradi");
            provider.setAccountStatus("ACTIVE");
            provider.setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
            provider.setPasswordHash(passwordEncoder.encode("Provider123!"));
            provider.setRoles(Set.of(providerRole));
            provider = userRepository.save(provider);
        }
        ProviderProfile profile = providerRepository.findByUserId(provider.getId()).orElse(null);
        if (profile == null) {
            profile = new ProviderProfile();
            profile.setUserId(provider.getId());
            profile.setDisplayName("Demo Provider");
            profile.setProviderType("INDIVIDUAL");
            profile.setHeadline("Trusted local professional in Takoradi");
            profile.setVerificationStatus("APPROVED");
            profile.setProfileVisibility("PUBLIC");
            profile.setIsAvailable(Boolean.TRUE);
            profile = providerRepository.save(profile);
        }
        // services.provider_id references provider_profiles.id, not users.id.
        addService(profile, "photography-videography", "Event photography coverage", "event-photography-coverage",
                "Full-day or half-day photo coverage for weddings, birthdays and corporate events in Takoradi and nearby towns.", "1500", false);
        addService(profile, "cleaning-home-maintenance", "Home deep cleaning", "home-deep-cleaning",
                "Deep cleaning for apartments and family homes, including kitchens, bathrooms and post-renovation resets.", "300", true);
        addService(profile, "plumbing-electrical", "Plumbing repair callout", "plumbing-repair-callout",
                "Leak repairs, pipe faults and socket/lighting faults diagnosed and fixed at your home.", "250", true);
    }

    private void addService(
            ProviderProfile provider, String categorySlug, String title, String slug, String description, String price, boolean instant) {
        Integer categoryId;
        try {
            categoryId = jdbcTemplate.queryForObject("SELECT id FROM categories WHERE slug = ?", Integer.class, categorySlug);
        } catch (RuntimeException ex) {
            log.warn("Demo service {} skipped: category {} missing", slug, categorySlug);
            return;
        }
        if (categoryId == null) {
            return;
        }
        ServiceListing service = new ServiceListing();
        service.setProviderId(provider.getId());
        service.setCategoryId(categoryId);
        service.setTitle(title);
        service.setSlug(slug);
        service.setDescription(description);
        service.setServiceMode("CUSTOMER_LOCATION");
        service.setPricingType("FIXED");
        service.setBasePrice(new BigDecimal(price));
        service.setCurrency("GHS");
        service.setInstantBookingEnabled(instant);
        service.setStatus("PUBLISHED");
        serviceRepository.save(service);
    }

    private boolean isPostgres() {
        try {
            if (jdbcTemplate.getDataSource() == null) {
                return false;
            }
            try (Connection connection = jdbcTemplate.getDataSource().getConnection()) {
                DatabaseMetaData metaData = connection.getMetaData();
                String product = metaData == null ? null : metaData.getDatabaseProductName();
                return product != null && product.toLowerCase().contains("postgre");
            }
        } catch (Exception ex) {
            log.debug("Could not determine database product; assuming non-PostgreSQL dialect", ex);
            return false;
        }
    }

    private static String slugify(String value) {
        return value.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
    }

    private Role ensureRole(String code, String name, String description) {
        return roleRepository.findByCodeIgnoreCase(code)
                .orElseGet(() -> roleRepository.save(new Role(code, name, description)));
    }
}
