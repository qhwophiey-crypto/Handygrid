package com.handygrid.admin;

import com.handygrid.admin.entity.AdminUser;
import com.handygrid.apiv1.ApiV1Exception;
import com.handygrid.auth.JwtAuthenticationFilter;
import com.handygrid.auth.JwtTokenProvider;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Sign-in logic for the separate admin account store. Unknown email and wrong
 * password are indistinguishable (401 INVALID_CREDENTIALS); a suspended
 * account with correct credentials answers 403 FORBIDDEN.
 */
@Service
@Transactional
public class AdminAuthService {

    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public AdminAuthService(AdminUserRepository adminUserRepository,
                              PasswordEncoder passwordEncoder,
                              JwtTokenProvider jwtTokenProvider) {
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    public record AdminLoginResult(String accessToken, long expiresInSeconds, AdminUser admin) {
    }

    public AdminLoginResult login(String email, String password) {
        if (!StringUtils.hasText(email) || !StringUtils.hasText(password)) {
            throw invalidCredentials();
        }
        AdminUser admin = adminUserRepository.findByEmailIgnoreCase(email.trim().toLowerCase())
                .orElseThrow(AdminAuthService::invalidCredentials);
        if (!passwordEncoder.matches(password, admin.getPasswordHash())) {
            throw invalidCredentials();
        }
        if (!admin.isActive()) {
            throw new ApiV1Exception(HttpStatus.FORBIDDEN, "FORBIDDEN", "This admin account is not active.");
        }
        admin.setLastLoginAt(LocalDateTime.now(ZoneOffset.UTC));
        adminUserRepository.save(admin);
        String accessToken = jwtTokenProvider.generateAdminToken(admin);
        long expiresInSeconds = jwtTokenProvider.getAccessTokenExpirationMs() / 1000L;
        return new AdminLoginResult(accessToken, expiresInSeconds, admin);
    }

    /** Resolves the authenticated admin (principal email) or throws 401. */
    @Transactional(readOnly = true)
    public AdminUser requireCurrentAdmin(Authentication authentication) {
        String email = authentication == null ? null : authentication.getName();
        if (!StringUtils.hasText(email) || "anonymousUser".equals(email)) {
            throw new ApiV1Exception(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
        }
        return adminUserRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiV1Exception(
                        HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Please sign in again."));
    }

    public void logout(HttpServletRequest request) {
        String bearer = request == null ? null : request.getHeader(HttpHeaders.AUTHORIZATION);
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            jwtTokenProvider.revokeAccessToken(bearer.substring(7).trim());
        }
    }

    /** Public admin shape shared by login/me/create/list: no password material. */
    public static Map<String, Object> toAdminBody(AdminUser admin) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", admin.getPublicId());
        out.put("email", admin.getEmail());
        out.put("firstName", admin.getFirstName());
        out.put("lastName", admin.getLastName());
        out.put("role", admin.getRole());
        return out;
    }

    public static boolean isAdminPrincipal(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY.equals(a.getAuthority()));
    }

    private static ApiV1Exception invalidCredentials() {
        return new ApiV1Exception(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
    }
}
