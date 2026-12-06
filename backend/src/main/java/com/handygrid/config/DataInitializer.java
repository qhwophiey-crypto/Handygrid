package com.handygrid.config;

import com.handygrid.user.RoleRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Owner: Member 1 (Foundation) & Member 6 (Auth)
 * Purpose: Seeds baseline roles (CUSTOMER, PROVIDER, ADMIN, SUPER_ADMIN) and a default Admin account on startup.
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String defaultAdminEmail;
    private final String defaultAdminPassword;

    public DataInitializer(
            RoleRepository roleRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.email:admin@handygrid.gh}") String defaultAdminEmail,
            @Value("${app.admin.password:AdminPassword123}") String defaultAdminPassword
    ) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.defaultAdminEmail = defaultAdminEmail;
        this.defaultAdminPassword = defaultAdminPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        ensureRole("CUSTOMER", "Customer", "Books and pays for services");
        ensureRole("PROVIDER", "Provider", "Lists and fulfils services");
        Role adminRole = ensureRole("ADMIN", "Administrator", "Manages platform operations");
        ensureRole("SUPER_ADMIN", "Super Administrator", "Manages platform-wide settings and administrators");

        if (!userRepository.existsByEmailIgnoreCase(defaultAdminEmail)) {
            User admin = new User();
            admin.setPublicId(UUID.randomUUID().toString());
            admin.setEmail(defaultAdminEmail.trim().toLowerCase());
            admin.setFirstName("HandyGrid");
            admin.setLastName("Admin");
            admin.setLocality("Takoradi Central");
            admin.setAccountStatus("ACTIVE");
            admin.setPasswordHash(passwordEncoder.encode(defaultAdminPassword));

            Set<Role> roles = new HashSet<>();
            roles.add(adminRole);
            admin.setRoles(roles);
            userRepository.save(admin);
        }
    }

    private Role ensureRole(String code, String name, String description) {
        return roleRepository.findByCodeIgnoreCase(code)
                .orElseGet(() -> roleRepository.save(new Role(code, name, description)));
    }
}
