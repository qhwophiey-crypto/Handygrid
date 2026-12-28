package com.handygrid.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Owner: Member 6
 * Purpose: Once-per-request JWT authentication filter populating Spring SecurityContext.
 *
 * <p>Two token families share the signing key and are separated by the
 * {@code typ} claim: customer tokens (no {@code typ}, resolved against the
 * {@code users} table) and admin tokens ({@code typ=admin}, resolved against
 * the separate {@code admin_users} table). Admin tokens carry
 * {@code ROLE_<role>} plus the {@link #ADMIN_TOKEN_AUTHORITY} marker that
 * SecurityConfig requires on admin paths, and are hard-blocked (403, ApiV1
 * error shape) on every path outside {@link #isAdminAllowedPath}. Customer
 * tokens never receive ROLE_ADMIN/ROLE_SUPER_ADMIN: a users-table ADMIN role
 * no longer grants admin API access.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    /** Marker authority present only on admin-store tokens; required by SecurityConfig on admin paths. */
    public static final String ADMIN_TOKEN_AUTHORITY = "ADMIN_TOKEN";

    private static final AntPathMatcher PATH_MATCHER = new AntPathMatcher();

    private final JwtTokenProvider jwtTokenProvider;
    private final UserRepository userRepository;
    private final AdminUserRepository adminUserRepository;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationFilter(JwtTokenProvider jwtTokenProvider, UserRepository userRepository,
                                    AdminUserRepository adminUserRepository, ObjectMapper objectMapper) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.userRepository = userRepository;
        this.adminUserRepository = adminUserRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String token = extractBearerToken(request);

        if (StringUtils.hasText(token) && jwtTokenProvider.validateToken(token)
                && !"REFRESH".equals(jwtTokenProvider.getTokenType(token))) {
            if (jwtTokenProvider.isAdminToken(token)) {
                if (!isAdminAllowedPath(request.getMethod(), request.getRequestURI())) {
                    writeForbidden(response);
                    return;
                }
                authenticateAdmin(request, token);
            } else {
                authenticateCustomer(request, token);
            }
        }

        filterChain.doFilter(request, response);
    }

    private void authenticateAdmin(HttpServletRequest request, String token) {
        String email = jwtTokenProvider.getEmailFromToken(token);
        Optional<AdminUser> adminOpt = adminUserRepository.findByEmailIgnoreCase(email);
        if (adminOpt.isEmpty() || !adminOpt.get().isActive()) {
            // Unknown or suspended admin: leave unauthenticated so protected
            // admin paths answer 401 and the account cannot ride a stale token.
            return;
        }
        AdminUser admin = adminOpt.get();
        List<SimpleGrantedAuthority> authorities = new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_" + admin.getRole().toUpperCase()));
        authorities.add(new SimpleGrantedAuthority(ADMIN_TOKEN_AUTHORITY));

        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(admin.getEmail(), null, authorities);
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    private void authenticateCustomer(HttpServletRequest request, String token) {
        String email = jwtTokenProvider.getEmailFromToken(token);
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);

        if (userOpt.isPresent()) {
            User user = userOpt.get();
            boolean statusAllowed = "ACTIVE".equalsIgnoreCase(user.getAccountStatus())
                    || "PENDING".equalsIgnoreCase(user.getAccountStatus());
            // Unverified accounts have no usable customer session: old tokens
            // issued before verification was required are rejected here too.
            if (statusAllowed && AuthService.isVerified(user)) {
                // Users-table ADMIN/SUPER_ADMIN roles are stripped: admin APIs
                // require an admin-store token (ADMIN_TOKEN authority) now.
                List<SimpleGrantedAuthority> authorities = user.getRoles().stream()
                        .map(role -> role.getCode().toUpperCase())
                        .filter(code -> !"ADMIN".equals(code) && !"SUPER_ADMIN".equals(code))
                        .map(code -> new SimpleGrantedAuthority("ROLE_" + code))
                        .collect(Collectors.toList());

                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(user.getEmail(), null, authorities);
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
        }
    }

    /**
     * Paths an admin token may touch: the admin API surfaces
     * ({@code /api/v1/admin/**}, {@code /api/admin/**}), the legacy
     * admin-only endpoints outside those prefixes (geography region/city
     * mutations and user search, each guarded by @PreAuthorize ADMIN in its
     * controller), the dashboard aggregator read used by dashboard-ts
     * (GET /api/v1/customer/dashboard), and infrastructure paths that must
     * never hard-fail on a presented admin token (health, WebSocket
     * handshake, error dispatch, static SPA documents).
     */
    static boolean isAdminAllowedPath(String method, String uri) {
        if (uri == null) {
            return false;
        }
        if (uri.startsWith("/api/v1/admin/") || uri.equals("/api/v1/admin")
                || uri.startsWith("/api/admin/")
                || uri.startsWith("/ws")
                || uri.equals("/error")) {
            return true;
        }
        if (HttpMethod.GET.matches(method)) {
            if (uri.equals("/api/v1/health")
                    || uri.equals("/api/v1/customer/dashboard")
                    || uri.equals("/api/users/search")) {
                return true;
            }
            if (!uri.startsWith("/api/")) {
                return true;
            }
        }
        if (HttpMethod.POST.matches(method) || HttpMethod.PUT.matches(method)) {
            // POST /api/v1/customer/bookings is the ops dashboard's
            // create-booking action (dashboard-ts handleCreateBooking);
            // admins act there through their migrated users row.
            return uri.equals("/api/v1/customer/bookings")
                    || PATH_MATCHER.match("/api/geography/regions", uri)
                    || PATH_MATCHER.match("/api/geography/regions/*", uri)
                    || PATH_MATCHER.match("/api/geography/cities", uri)
                    || PATH_MATCHER.match("/api/geography/cities/*", uri);
        }
        return false;
    }

    private void writeForbidden(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("code", "FORBIDDEN");
        body.put("detail", "You do not have permission to do that.");
        body.put("title", "You do not have permission to do that.");
        body.put("errors", List.of());
        objectMapper.writeValue(response.getOutputStream(), body);
    }

    public static String extractBearerToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7).trim();
        }
        return null;
    }
}
