package com.handygrid.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Blocks feature mutations for authenticated users whose email is not yet
 * verified ({@code users.email_verified_at IS NULL}).
 *
 * <p>Login intentionally remains allowed for unverified users (see
 * {@code AuthService}: only SUSPENDED/BANNED/DEACTIVATED are blocked there);
 * this filter is the restriction layer instead. It runs after
 * {@link JwtAuthenticationFilter} (registered via {@code addFilterAfter} in
 * SecurityConfig), resolves the principal exactly like
 * {@link CurrentUserResolver#principalEmail} (User entity or email String),
 * and looks the account up fresh in {@link UserRepository} so a verification
 * completed after the token was issued takes effect immediately.
 *
 * <p>RESTRICTED SET — the single explicit list of mutating endpoints (method +
 * Ant path) that unverified users may not call. Keep it in sync with the
 * controllers; GETs are never restricted. Login, register, verify-email,
 * resend, refresh, logout and {@code GET /users/me} are deliberately absent.
 * The unauthenticated Paystack webhook is explicitly excluded (it also has no
 * user authentication, so this filter would no-op on it anyway). There is no
 * withdrawal/payout HTTP controller yet (WalletController is an empty stub and
 * WithdrawalService has no HTTP binding); the {@code /api/wallet/**} mutation
 * matchers below reserve that surface so a future wallet controller is covered.
 */
@Component
public class EmailVerificationGuardFilter extends OncePerRequestFilter {

    public static final String CODE = "EMAIL_NOT_VERIFIED";
    public static final String DETAIL = "Verify your email to finish setting up your account.";

    private static final AntPathRequestMatcher PAYSTACK_WEBHOOK =
            new AntPathRequestMatcher("/api/payments/webhooks/paystack", HttpMethod.POST.name());

    private static final List<RequestMatcher> RESTRICTED = List.of(
            // Booking creation (legacy + v1 customer dashboard) and lifecycle mutations.
            new AntPathRequestMatcher("/api/bookings", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/customer/bookings", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/bookings/*/accept", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/bookings/*/reject", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/bookings/*/cancel", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/bookings/*/start", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/bookings/*/complete", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/bookings/*/confirm-completion", HttpMethod.POST.name()),
            // Payments: initialize and any other payment mutation (webhook excluded below).
            new AntPathRequestMatcher("/api/payments/initialize", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/payments/**", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/payments/**", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/payments/**", HttpMethod.PATCH.name()),
            new AntPathRequestMatcher("/api/payments/**", HttpMethod.DELETE.name()),
            // Admin payment mutations (refunds / commission settings).
            new AntPathRequestMatcher("/api/admin/refunds/payment/*", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/admin/commission-settings", HttpMethod.POST.name()),
            // Withdrawal/payout surface (no controller endpoint exists yet; see class doc).
            new AntPathRequestMatcher("/api/wallet/**", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/wallet/**", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/wallet/**", HttpMethod.PATCH.name()),
            new AntPathRequestMatcher("/api/wallet/**", HttpMethod.DELETE.name()),
            // Provider onboarding submit + service create/publish (v1 and legacy).
            new AntPathRequestMatcher("/api/v1/providers/me/profile", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/providers/me/services", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/providers/me/services/*/publish", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/providers/profile", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/providers/documents", HttpMethod.POST.name()),
            // Provider operating setup: availability, service areas, locations.
            new AntPathRequestMatcher("/api/availability", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/availability/hours", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/availability/*", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/availability/hours/*", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/availability/*", HttpMethod.DELETE.name()),
            new AntPathRequestMatcher("/api/availability/hours/*", HttpMethod.DELETE.name()),
            new AntPathRequestMatcher("/api/provider/service-areas", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/provider/service-areas/*", HttpMethod.DELETE.name()),
            new AntPathRequestMatcher("/api/provider/locations", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/provider/locations/*", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/provider/locations/*/primary", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/provider/locations/*", HttpMethod.DELETE.name())
    );

    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public EmailVerificationGuardFilter(UserRepository userRepository, ObjectMapper objectMapper) {
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (isRestricted(request) && isUnverifiedAuthenticatedUser()) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("code", CODE);
            body.put("detail", DETAIL);
            body.put("title", DETAIL);
            body.put("errors", List.of());
            objectMapper.writeValue(response.getOutputStream(), body);
            return;
        }
        filterChain.doFilter(request, response);
    }

    private boolean isRestricted(HttpServletRequest request) {
        // Explicit exclusion first: the webhook is unauthenticated and
        // HMAC-verified in its controller, never subject to this guard.
        if (PAYSTACK_WEBHOOK.matches(request)
                || request.getRequestURI() != null
                        && request.getRequestURI().startsWith("/api/payments/webhooks/")) {
            return false;
        }
        return RESTRICTED.stream().anyMatch(matcher -> matcher.matches(request));
    }

    private boolean isUnverifiedAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }
        String email = principalEmail(authentication);
        if (!StringUtils.hasText(email) || "anonymousUser".equals(email)) {
            return false;
        }
        // Admin-store principals are not users-table accounts; the email
        // verification guard applies to customer/provider accounts only.
        boolean adminToken = authentication.getAuthorities().stream()
                .anyMatch(a -> JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY.equals(a.getAuthority()));
        if (adminToken) {
            return false;
        }
        return userRepository.findByEmailIgnoreCase(email)
                .map(user -> user.getEmailVerifiedAt() == null)
                .orElse(false);
    }

    /** Mirrors {@code CurrentUserResolver.principalEmail}: User entity, email String, or name. */
    private static String principalEmail(Authentication authentication) {
        Object principal = authentication.getPrincipal();
        if (principal instanceof User user) {
            return user.getEmail();
        }
        if (principal instanceof String email) {
            return email;
        }
        return authentication.getName();
    }
}
