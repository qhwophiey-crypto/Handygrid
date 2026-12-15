
package com.handygrid.provider;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.provider.dto.UpdateProviderProfileRequest;
import com.handygrid.provider.dto.ProviderProfileResponse;
import com.handygrid.provider.entity.ProviderProfile;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProviderService {

    private final ProviderRepository providerRepository;
    private final CurrentUserResolver currentUserResolver;

    public ProviderService(
            ProviderRepository providerRepository,
            CurrentUserResolver currentUserResolver) {
        this.providerRepository = providerRepository;
        this.currentUserResolver = currentUserResolver;
    }

    // Update provider profile
    @Transactional
    public ProviderProfileResponse updateProfile(
            Authentication authentication,
            UpdateProviderProfileRequest request) {

        if (!currentUserResolver.hasRole(authentication, "PROVIDER")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only providers can update provider profiles");
        }

        Integer userId = currentUserResolver.requireUserId(authentication);

        ProviderProfile profile = providerRepository.findByUserId(userId)
                .orElseGet(() -> {
                    ProviderProfile newProfile = new ProviderProfile();
                    newProfile.setUserId(userId);
                    return newProfile;
                });

        profile.setDisplayName(request.getDisplayName());
        profile.setHeadline(request.getHeadline());
        profile.setBiography(request.getBiography());
        profile.setProviderType(
                request.getProviderType() != null
                        ? request.getProviderType()
                        : "INDIVIDUAL");
        profile.setBusinessName(request.getBusinessName());
        profile.setYearsExperience(request.getYearsExperience());

        ProviderProfile savedProfile = providerRepository.save(profile);

        return new ProviderProfileResponse(savedProfile);
    }

    // Get logged-in provider's profile
    @Transactional(readOnly = true)
    public ProviderProfileResponse getMyProfile(
            Authentication authentication) {

        if (!currentUserResolver.hasRole(authentication, "PROVIDER")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only providers can view provider profiles");
        }

        Integer userId = currentUserResolver.requireUserId(authentication);

        ProviderProfile profile = providerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Provider profile not found"));

        return new ProviderProfileResponse(profile);
    }
}
