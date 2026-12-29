package com.handygrid.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.EmailVerificationGuardFilter;
import com.handygrid.auth.JwtAuthenticationFilter;
import com.handygrid.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * Owner: Member 1 (Foundation / Integration) & Member 6 (Auth)
 * Purpose: Spring Security filter chain, JWT authentication filter, and role-based access rules.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final EmailVerificationGuardFilter emailVerificationGuardFilter;
    private final ObjectMapper objectMapper;
    private final ObjectProvider<RequestMappingHandlerMapping> requestMappingHandlerMapping;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter,
            EmailVerificationGuardFilter emailVerificationGuardFilter, ObjectMapper objectMapper,
            ObjectProvider<RequestMappingHandlerMapping> requestMappingHandlerMapping) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.emailVerificationGuardFilter = emailVerificationGuardFilter;
        this.objectMapper = objectMapper;
        this.requestMappingHandlerMapping = requestMappingHandlerMapping;
    }

    @Bean
    public FilterRegistrationBean<EmailVerificationGuardFilter> emailVerificationGuardFilterRegistration(
            EmailVerificationGuardFilter filter) {
        // The guard must run only inside the security chain, immediately after
        // JwtAuthenticationFilter populates the SecurityContext. Disable the
        // servlet-container registration Spring Boot would otherwise apply to
        // this @Component filter (OncePerRequestFilter would then make the
        // in-chain execution a no-op if the container ran it first).
        FilterRegistrationBean<EmailVerificationGuardFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, authException) -> {
                            // Unknown paths have no controller mapping, so MVC's
                            // 404 handling (ApiV1ExceptionHandler) never runs and
                            // anonymous callers would see 401 for a resource that
                            // does not exist. Render the same NOT_FOUND body here.
                            if (!hasRequestMapping(request)) {
                                response.setStatus(HttpServletResponse.SC_NOT_FOUND);
                                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                                Map<String, Object> body = new LinkedHashMap<>();
                                body.put("code", "NOT_FOUND");
                                body.put("detail", "The requested resource was not found.");
                                body.put("title", "The requested resource was not found.");
                                body.put("errors", List.of());
                                objectMapper.writeValue(response.getOutputStream(), body);
                                return;
                            }
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            objectMapper.writeValue(
                                    response.getOutputStream(),
                                    ApiResponse.error("Authentication is required to access this resource")
                            );
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            objectMapper.writeValue(
                                    response.getOutputStream(),
                                    ApiResponse.error("You do not have permission to access this resource")
                            );
                        })
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/api/auth/register",
                                "/api/auth/signup",
                                "/api/auth/login",
                                "/api/auth/logout",
                                "/api/auth/refresh",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/ws/**"
                        ).permitAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/categories/**",
                                "/api/services/**",
                                "/api/providers/*/reviews",
                                "/api/providers/*/service-areas",
                                "/api/providers/*/serviceability",
                                "/api/availability/hours/*",
                                "/api/availability/slots/*",
                                "/api/availability/dates/*",
                                "/api/geography/**",
                                "/api/search/**"
                        ).permitAll()
                        .requestMatchers("/api/v1/health").permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/admin/auth/login",
                                "/api/v1/auth/register",
                                "/api/v1/auth/login",
                                "/api/v1/auth/refresh",
                                "/api/v1/auth/logout",
                                "/api/v1/auth/verify-email",
                                "/api/v1/auth/verify-registration",
                                "/api/v1/auth/verify-phone",
                                "/api/v1/auth/resend",
                                "/api/v1/auth/password/forgot",
                                "/api/v1/auth/password/reset"
                        ).permitAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/auth/capabilities",
                                "/api/v1/categories",
                                "/api/v1/search/services",
                                "/api/v1/services/*",
                                "/api/v1/regions",
                                "/api/v1/regions/*/cities",
                                "/api/v1/providers/*/reviews",
                                "/api/v1/providers/*/rating-summary"
                        ).permitAll()
                        // Admin APIs require an admin-store token (typ=admin, marked with the
                        // ADMIN_TOKEN authority by JwtAuthenticationFilter). Customer tokens
                        // never carry it — ROLE_ADMIN alone no longer opens these paths;
                        // @PreAuthorize inside controllers still narrows by ROLE_*.
                        .requestMatchers("/api/admin/**", "/api/v1/admin/**")
                                .hasAuthority(JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY)
                        // Legacy admin-only endpoints outside the /admin prefixes
                        // (LocationController geography mutations, UserController search),
                        // likewise gated to admin-store tokens.
                        .requestMatchers(HttpMethod.POST, "/api/geography/regions", "/api/geography/cities")
                                .hasAuthority(JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY)
                        .requestMatchers(HttpMethod.PUT, "/api/geography/regions/**", "/api/geography/cities/**")
                                .hasAuthority(JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY)
                        .requestMatchers(HttpMethod.GET, "/api/users/search")
                                .hasAuthority(JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY)
                        // Paystack posts here with no user session. It is authenticated by an HMAC
                        // signature over the raw body, verified in PaystackWebhookController, not by
                        // the JWT filter. Scoped to this exact path so nothing else opens up.
                        .requestMatchers(HttpMethod.POST, "/api/payments/webhooks/paystack").permitAll()
                        // CSRF is disabled for this chain (stateless JWT), which is what the webhook
                        // requires; the signature is the CSRF-equivalent check for that route.
                        // Single-origin deployment: both SPAs (main app at /,
                        // dashboard-ts under /dashboard/**) and their static
                        // assets are public documents. Route guards run in the
                        // client; every API under /api/** stays authenticated
                        // (this matcher deliberately excludes /api/, /ws,
                        // Swagger and API-docs paths).
                        .requestMatchers((org.springframework.security.web.util.matcher.RequestMatcher) request -> {
                            if (!"GET".equals(request.getMethod())) {
                                return false;
                            }
                            String uri = request.getRequestURI();
                            return !uri.startsWith("/api/") && !uri.equals("/api")
                                    && !uri.startsWith("/ws")
                                    && !uri.startsWith("/swagger")
                                    && !uri.startsWith("/v3")
                                    && !uri.equals("/error");
                        }).permitAll()
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(emailVerificationGuardFilter, JwtAuthenticationFilter.class);

        return http.build();
    }

    /**
     * Whether any @RequestMapping handler matches this request's method and
     * path. Used only to render 404 (instead of 401) for paths that do not
     * exist at all; protected endpoints that require authentication still
     * produce 401 via the entry point above. bean may be absent in sliced
     * tests, in which case we assume a mapping exists (401 behaviour).
     */
    private boolean hasRequestMapping(HttpServletRequest request) {
        RequestMappingHandlerMapping mapping = requestMappingHandlerMapping.getIfAvailable();
        if (mapping == null) {
            return true;
        }
        try {
            return mapping.getHandler(request) != null;
        } catch (Exception ex) {
            // e.g. path matches a mapping but the HTTP method does not:
            // the endpoint exists, so keep the 401 behaviour.
            return true;
        }
    }
}
