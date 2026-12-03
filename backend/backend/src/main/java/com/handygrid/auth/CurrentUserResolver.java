package com.handygrid.auth;

import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8
 * Purpose: Resolve the authenticated principal into a User entity for service-layer
 * authorization checks.
 *
 * JwtAuthenticationFilter sets the principal to the user's email string with authorities
 * of the form ROLE_&lt;ROLE_CODE&gt;. Module services (booking, etc.) resolve ownership via
 * this resolver instead of trusting client-supplied ids, so cross-user access to other
 * customers'/providers' bookings is rejected. Authorities are matched case-insensitively
 * against the role code (the ROLE_ prefix is added by the filter).
 */
@Component
public class CurrentUserResolver {

    private final UserRepository userRepository;

    public CurrentUserResolver(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** Returns the authenticated User or throws 401. */
    public User requireUser(Authentication authentication) {
        String email = principalEmail(authentication);
        if (!StringUtils.hasText(email)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User is not authenticated");
        }
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Authenticated account no longer exists"));
    }

    /** Returns the authenticated User's id or throws 401. */
    public Integer requireUserId(Authentication authentication) {
        return requireUser(authentication).getId();
    }

    public boolean hasRole(Authentication authentication, String... roleCodes) {
        if (authentication == null || roleCodes == null) {
            return false;
        }
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            String granted = authority.getAuthority();
            for (String code : roleCodes) {
                if (granted != null && granted.equalsIgnoreCase("ROLE_" + code)) {
                    return true;
                }
            }
        }
        return false;
    }

    private String principalEmail(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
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
