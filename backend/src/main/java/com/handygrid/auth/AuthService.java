package com.handygrid.auth;

import com.handygrid.auth.dto.AuthResponse;
import com.handygrid.auth.dto.LoginRequest;
import com.handygrid.auth.dto.LogoutRequest;
import com.handygrid.auth.dto.RefreshTokenRequest;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.user.RoleRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.dto.UserProfileDto;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import com.handygrid.user.entity.UserSession;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 6
 * Purpose: Authentication business logic for registration (sign up), login, logout, and token refresh.
 */
@Service
public class AuthService {

    private static final String DEFAULT_LOCALITY = "Windy Ridge, Takoradi";
    private static final String PASSWORDLESS_SENTINEL = "HANDYGRID_PASSWORDLESS_AUTH_TOKEN";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserSessionRepository userSessionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserSessionRepository userSessionRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userSessionRepository = userSessionRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String ipAddress, String userAgent) {
        String cleanEmail = normalizeEmail(request.getEmail());
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email address already exists.");
        }

        String cleanPhone = StringUtils.hasText(request.getPhone()) ? request.getPhone().trim() : null;
        if (cleanPhone != null && userRepository.existsByPhoneNumber(cleanPhone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this phone number already exists.");
        }

        String[] nameParts = resolveFirstAndLastName(request.getFullName(), request.getFirstName(), request.getLastName());

        User user = new User();
        user.setPublicId(UUID.randomUUID().toString());
        user.setEmail(cleanEmail);
        user.setPhoneNumber(cleanPhone);
        user.setFirstName(nameParts[0]);
        user.setLastName(nameParts[1]);
        user.setLocality(StringUtils.hasText(request.getLocality()) ? request.getLocality().trim() : DEFAULT_LOCALITY);
        user.setAccountStatus("ACTIVE");
        user.setLastLoginAt(LocalDateTime.now(ZoneOffset.UTC));

        String rawPassword = StringUtils.hasText(request.getPassword())
                ? request.getPassword()
                : PASSWORDLESS_SENTINEL;
        user.setPasswordHash(passwordEncoder.encode(rawPassword));

        String roleCode = resolveRequestedRoleCode(request.getRole());
        Role assignedRole = getOrCreateRole(roleCode);
        Set<Role> roles = new HashSet<>();
        roles.add(assignedRole);
        user.setRoles(roles);

        User savedUser = userRepository.save(user);
        return createSessionAndAuthResponse(savedUser, null, ipAddress, userAgent);
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String ipAddress, String userAgent) {
        String cleanEmail = normalizeEmail(request.getEmail());

        User user = userRepository.findByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid email or password."
                ));

        validateAccountActive(user);

        if (StringUtils.hasText(request.getPassword())) {
            if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
            }
        } else {
            // Supports the passwordless email-only login form on the frontend (/sign-in and AuthModal)
            // only if the account was created without a custom password.
            if (!passwordEncoder.matches(PASSWORDLESS_SENTINEL, user.getPasswordHash())) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Password is required for this account."
                );
            }
        }

        // Password check happens first so an incorrect password never reveals
        // the verification state. A correct password on an unverified account
        // issues no access token and no refresh session.
        if (!isVerified(user)) {
            throw new AccountPendingException(user.getEmail());
        }

        user.setLastLoginAt(LocalDateTime.now(ZoneOffset.UTC));
        User savedUser = userRepository.save(user);

        return createSessionAndAuthResponse(savedUser, request.getDeviceLabel(), ipAddress, userAgent);
    }

    /** An account is verified when either its email or its phone is confirmed. */
    public static boolean isVerified(User user) {
        return user != null && (user.getEmailVerifiedAt() != null || user.getPhoneVerifiedAt() != null);
    }

    /**
     * Starts a fresh session for a user whose verification just succeeded
     * (registration verify by email or SMS). Same token/cookie contract as login.
     */
    @Transactional
    public AuthResponse issueVerifiedSession(User user, String ipAddress, String userAgent) {
        user.setLastLoginAt(LocalDateTime.now(ZoneOffset.UTC));
        User savedUser = userRepository.save(user);
        return createSessionAndAuthResponse(savedUser, null, ipAddress, userAgent);
    }

    @Transactional
    public void logout(String bearerToken, LogoutRequest logoutRequest, String authenticatedEmail) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        if (StringUtils.hasText(bearerToken)) {
            jwtTokenProvider.revokeAccessToken(bearerToken);
        }

        if (logoutRequest != null && StringUtils.hasText(logoutRequest.getRefreshToken())) {
            String refreshHash = jwtTokenProvider.sha256Hex(logoutRequest.getRefreshToken().trim());
            userSessionRepository.findByRefreshTokenHash(refreshHash).ifPresent(session -> {
                if (session.getRevokedAt() == null) {
                    session.setRevokedAt(now);
                    userSessionRepository.save(session);
                }
            });
        }

        String emailToRevoke = authenticatedEmail;
        if (!StringUtils.hasText(emailToRevoke) && StringUtils.hasText(bearerToken)) {
            try {
                emailToRevoke = jwtTokenProvider.getEmailFromToken(bearerToken);
            } catch (Exception ignored) {
                // ignore invalid token during logout
            }
        }

        if (StringUtils.hasText(emailToRevoke)) {
            userRepository.findByEmailIgnoreCase(emailToRevoke)
                    .ifPresent(user -> userSessionRepository.revokeAllActiveSessionsForUser(user.getId(), now));
        }
    }

    @Transactional
    public AuthResponse refreshToken(RefreshTokenRequest request, String ipAddress, String userAgent) {
        String rawRefreshToken = request.getRefreshToken().trim();
        if (!jwtTokenProvider.validateToken(rawRefreshToken)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token.");
        }

        String refreshHash = jwtTokenProvider.sha256Hex(rawRefreshToken);
        UserSession existingSession = userSessionRepository.findByRefreshTokenHash(refreshHash)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Refresh session not found or already revoked."
                ));

        if (!existingSession.isActive()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh session has expired or been revoked.");
        }

        User user = existingSession.getUser();
        validateAccountActive(user);
        if (!isVerified(user)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account verification required.");
        }

        existingSession.setRevokedAt(LocalDateTime.now(ZoneOffset.UTC));
        userSessionRepository.save(existingSession);

        return createSessionAndAuthResponse(user, existingSession.getDeviceLabel(), ipAddress, userAgent);
    }

    private AuthResponse createSessionAndAuthResponse(
            User user,
            String deviceLabel,
            String ipAddress,
            String userAgent
    ) {
        String accessToken = jwtTokenProvider.generateAccessToken(user);
        String refreshToken = jwtTokenProvider.generateRefreshToken(user);

        UserSession session = new UserSession();
        session.setUser(user);
        session.setRefreshTokenHash(jwtTokenProvider.sha256Hex(refreshToken));
        session.setDeviceLabel(deviceLabel != null ? truncate(deviceLabel, 160) : "Web Browser");
        session.setIpAddress(truncate(ipAddress, 64));
        session.setUserAgent(truncate(userAgent, 500));
        session.setExpiresAt(
                LocalDateTime.now(ZoneOffset.UTC)
                        .plus(Duration.ofMillis(jwtTokenProvider.getRefreshTokenExpirationMs()))
        );
        userSessionRepository.save(session);

        long expiresInSeconds = jwtTokenProvider.getAccessTokenExpirationMs() / 1000L;
        return new AuthResponse(
                accessToken,
                refreshToken,
                expiresInSeconds,
                UserProfileDto.fromEntity(user)
        );
    }

    private void validateAccountActive(User user) {
        String status = user.getAccountStatus();
        if ("SUSPENDED".equalsIgnoreCase(status)
                || "BANNED".equalsIgnoreCase(status)
                || "DEACTIVATED".equalsIgnoreCase(status)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your account is currently " + status.toLowerCase() + ". Please contact support."
            );
        }
    }

    private String normalizeEmail(String email) {
        if (!StringUtils.hasText(email) || !email.contains("@")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid email address.");
        }
        return email.trim().toLowerCase();
    }

    public static String[] resolveFirstAndLastName(String fullName, String firstName, String lastName) {
        if (StringUtils.hasText(firstName)) {
            String first = firstName.trim();
            String last = StringUtils.hasText(lastName) ? lastName.trim() : "";
            if (first.length() < 2 && (first + last).length() < 2) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter your full name.");
            }
            return new String[]{first, last};
        }

        if (!StringUtils.hasText(fullName) || fullName.trim().length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter your full name.");
        }

        String trimmed = fullName.trim().replaceAll("\\s+", " ");
        int spaceIndex = trimmed.indexOf(' ');
        if (spaceIndex < 0) {
            return new String[]{trimmed, ""};
        }
        return new String[]{
                trimmed.substring(0, spaceIndex).trim(),
                trimmed.substring(spaceIndex + 1).trim()
        };
    }

    /**
     * Self-registration can never grant an admin role: admin accounts live in
     * the separate admin_users store (created by a SUPER_ADMIN via
     * /api/v1/admin/accounts), so a requested ADMIN/SUPER_ADMIN — and any email
     * merely containing "admin" — falls through to CUSTOMER.
     */
    private String resolveRequestedRoleCode(String requestedRole) {
        if (StringUtils.hasText(requestedRole)) {
            String normalized = requestedRole.trim().toUpperCase();
            if ("PROVIDER".equals(normalized) || "SERVICE_PROVIDER".equals(normalized)) {
                return "PROVIDER";
            }
            if ("CUSTOMER".equals(normalized)) {
                return "CUSTOMER";
            }
        }
        return "CUSTOMER";
    }

    private Role getOrCreateRole(String code) {
        Optional<Role> existing = roleRepository.findByCodeIgnoreCase(code);
        if (existing.isPresent()) {
            return existing.get();
        }
        String displayName = switch (code.toUpperCase()) {
            case "PROVIDER" -> "Provider";
            case "ADMIN" -> "Administrator";
            case "SUPER_ADMIN" -> "Super Administrator";
            default -> "Customer";
        };
        Role role = new Role(code.toUpperCase(), displayName, displayName + " role");
        return roleRepository.save(role);
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}
