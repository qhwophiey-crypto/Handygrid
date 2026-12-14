
package com.handygrid.user;

import com.handygrid.auth.AuthService;
import com.handygrid.user.dto.UpdateProfileRequest;
import com.handygrid.user.dto.UserProfileDto;
import com.handygrid.user.entity.User;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 6
 * Purpose: User account management, profile retrieval,
 * profile update, and user search operations.
 */
@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public UserProfileDto getCurrentUserProfile(String email) {
        User user = findUserByEmailOrThrow(email);
        return UserProfileDto.fromEntity(user);
    }

    @Transactional
    public UserProfileDto updateCurrentUserProfile(
            String email,
            UpdateProfileRequest request) {

        User user = findUserByEmailOrThrow(email);

        if (StringUtils.hasText(request.getFullName())
                || StringUtils.hasText(request.getFirstName())) {

            String[] parts = AuthService.resolveFirstAndLastName(
                    request.getFullName(),
                    request.getFirstName(),
                    request.getLastName()
            );

            user.setFirstName(parts[0]);
            user.setLastName(parts[1]);

        } else if (request.getLastName() != null) {
            user.setLastName(request.getLastName().trim());
        }

        if (request.getPhone() != null) {
            String cleanPhone = request.getPhone().trim();

            if (!cleanPhone.isEmpty()
                    && !cleanPhone.equals(user.getPhoneNumber())) {

                if (userRepository.existsByPhoneNumber(cleanPhone)) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "An account with this phone number already exists."
                    );
                }

                user.setPhoneNumber(cleanPhone);

            } else if (cleanPhone.isEmpty()) {
                user.setPhoneNumber(null);
            }
        }

        if (StringUtils.hasText(request.getLocality())) {
            user.setLocality(request.getLocality().trim());
        }

        if (request.getProfileImageUrl() != null) {
            user.setProfileImageUrl(
                    request.getProfileImageUrl().isBlank()
                            ? null
                            : request.getProfileImageUrl().trim()
            );
        }

        User saved = userRepository.save(user);
        return UserProfileDto.fromEntity(saved);
    }

    /**
     * Searches active user accounts using a keyword
     * and returns the results in pages.
     */
    @Transactional(readOnly = true)
    public Page<UserProfileDto> searchUsers(
            String keyword,
            Pageable pageable) {

        String searchKeyword = StringUtils.hasText(keyword)
                ? keyword.trim()
                : null;

        return userRepository.searchActiveUsers(searchKeyword, pageable)
                .map(UserProfileDto::fromEntity);
    }

    private User findUserByEmailOrThrow(String email) {

        if (!StringUtils.hasText(email)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "User is not authenticated"
            );
        }

        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User account not found"
                ));
    }
}
