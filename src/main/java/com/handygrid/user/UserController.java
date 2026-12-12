
package com.handygrid.user;

import com.handygrid.common.ApiResponse;
import com.handygrid.user.dto.UpdateProfileRequest;
import com.handygrid.user.dto.UserProfileDto;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 6
 * Purpose: REST endpoints for authenticated user profiles
 * and administrative user search.
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileDto>> getCurrentUser(
            Authentication authentication) {

        String email = authentication != null
                ? authentication.getName()
                : null;

        UserProfileDto profile =
                userService.getCurrentUserProfile(email);

        return ResponseEntity.ok(
                ApiResponse.ok("User profile retrieved successfully", profile)
        );
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileDto>> updateCurrentUser(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request) {

        String email = authentication != null
                ? authentication.getName()
                : null;

        UserProfileDto updated =
                userService.updateCurrentUserProfile(email, request);

        return ResponseEntity.ok(
                ApiResponse.ok("User profile updated successfully", updated)
        );
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Page<UserProfileDto>>> searchUsers(
            @RequestParam(required = false) String keyword,
            @PageableDefault(
                    size = 20,
                    sort = "createdAt",
                    direction = Sort.Direction.DESC
            ) Pageable pageable) {

        Page<UserProfileDto> users =
                userService.searchUsers(keyword, pageable);

        return ResponseEntity.ok(
                ApiResponse.ok("Users retrieved successfully", users)
        );
    }
}
