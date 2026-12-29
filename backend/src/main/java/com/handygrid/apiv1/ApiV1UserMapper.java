package com.handygrid.apiv1;

import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

/**
 * Maps the backend {@link User} entity onto the frontend's AuthUser shape
 * (frontend/src/services/authService.js) and resolves the authenticated user
 * from the JWT authentication (subject = email).
 */
final class ApiV1UserMapper {

    private ApiV1UserMapper() {
    }

    static User requireUser(UserRepository userRepository, Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            throw new ApiV1Exception(
                    HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
        }
        return userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ApiV1Exception(
                        HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Please sign in again."));
    }

    static Map<String, Object> toFrontendUser(User user) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", user.getId());
        out.put("publicId", user.getPublicId());
        out.put("email", user.getEmail());
        out.put("phone", user.getPhoneNumber());
        out.put("firstName", user.getFirstName());
        out.put("lastName", user.getLastName());
        out.put("profileImageUrl", user.getProfileImageUrl());
        out.put("accountStatus", user.getAccountStatus());
        out.put("emailVerifiedAt", user.getEmailVerifiedAt() == null ? null : user.getEmailVerifiedAt().toString());
        out.put("phoneVerifiedAt", user.getPhoneVerifiedAt() == null ? null : user.getPhoneVerifiedAt().toString());
        List<String> roles = user.getRoles() == null
                ? List.of()
                : user.getRoles().stream().map(Role::getCode).sorted().toList();
        out.put("roles", roles);
        out.put("permissions", List.of());
        return out;
    }
}
