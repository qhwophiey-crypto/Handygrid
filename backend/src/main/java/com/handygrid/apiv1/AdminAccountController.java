package com.handygrid.apiv1;

import com.handygrid.admin.AdminAuthService;
import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * SUPER_ADMIN-only management of the separate admin account store:
 * POST /api/v1/admin/accounts creates an operator account and
 * GET /api/v1/admin/accounts lists them as {"admins":[...]}.
 * Validation messages mirror the customer register flow in
 * ApiV1AuthController (including the 8-64 character password policy).
 */
@RestController
@RequestMapping("/api/v1/admin/accounts")
@PreAuthorize("hasRole('SUPER_ADMIN')")
@Transactional
public class AdminAccountController {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminAccountController(AdminUserRepository adminUserRepository, PasswordEncoder passwordEncoder) {
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public record CreateAdminBody(String email, String firstName, String lastName, String password, String role) {
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(@RequestBody(required = false) CreateAdminBody body) {
        List<ApiV1Exception.FieldError> errors = new ArrayList<>();
        if (body == null || blankOrTooLong(body.firstName(), 60)) {
            errors.add(new ApiV1Exception.FieldError("firstName", "Enter your first name (up to 60 characters)."));
        }
        if (body == null || blankOrTooLong(body.lastName(), 60)) {
            errors.add(new ApiV1Exception.FieldError("lastName", "Enter your last name (up to 60 characters)."));
        }
        String email = body == null || body.email() == null ? "" : body.email().trim().toLowerCase();
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            errors.add(new ApiV1Exception.FieldError("email", "Enter a valid email address."));
        }
        if (body == null || body.password() == null || body.password().length() < 8 || body.password().length() > 64) {
            errors.add(new ApiV1Exception.FieldError("password", "Use 8 to 64 characters."));
        }
        String role = body == null || body.role() == null ? "" : body.role().trim().toUpperCase();
        if (!AdminUser.ROLE_ADMIN.equals(role) && !AdminUser.ROLE_SUPER_ADMIN.equals(role)) {
            errors.add(new ApiV1Exception.FieldError("role", "Choose a valid role."));
        }
        if (!errors.isEmpty()) {
            throw ApiV1Exception.validation(errors);
        }
        if (adminUserRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiV1Exception(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email address already exists.");
        }

        AdminUser admin = new AdminUser();
        admin.setPublicId(UUID.randomUUID().toString());
        admin.setEmail(email);
        admin.setFirstName(body.firstName().trim());
        admin.setLastName(body.lastName().trim());
        admin.setRole(role);
        admin.setStatus(AdminUser.STATUS_ACTIVE);
        // Operator-created account: trusted, verified from the start.
        admin.setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
        admin.setPasswordHash(passwordEncoder.encode(body.password()));
        adminUserRepository.save(admin);

        return ResponseEntity.status(HttpStatus.CREATED).body(AdminAuthService.toAdminBody(admin));
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Map<String, Object> list() {
        List<Map<String, Object>> admins = adminUserRepository.findAllByOrderByEmailAsc().stream()
                .map(AdminAuthService::toAdminBody)
                .toList();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("admins", admins);
        return out;
    }

    private boolean blankOrTooLong(String value, int max) {
        return value == null || value.trim().isEmpty() || value.trim().length() > max;
    }
}
