
package com.handygrid.provider.dto;

import com.handygrid.provider.entity.ProviderProfile;
import java.math.BigDecimal;

public class ProviderProfileResponse {

    private Integer id;
    private String displayName;
    private String headline;
    private String biography;
    private String providerType;
    private String businessName;
    private Integer yearsExperience;
    private BigDecimal averageRating;
    private Integer totalReviews;
    private Integer completedJobs;
    private Boolean isAvailable;

    public ProviderProfileResponse(ProviderProfile profile) {
        this.id = profile.getId();
        this.displayName = profile.getDisplayName();
        this.headline = profile.getHeadline();
        this.biography = profile.getBiography();
        this.providerType = profile.getProviderType();
        this.businessName = profile.getBusinessName();
        this.yearsExperience = profile.getYearsExperience();
        this.averageRating = profile.getAverageRating();
        this.totalReviews = profile.getTotalReviews();
        this.completedJobs = profile.getCompletedJobs();
        this.isAvailable = profile.getIsAvailable();
    }

    public Integer getId() {
        return id;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getHeadline() {
        return headline;
    }

    public String getBiography() {
        return biography;
    }

    public String getProviderType() {
        return providerType;
    }

    public String getBusinessName() {
        return businessName;
    }

    public Integer getYearsExperience() {
        return yearsExperience;
    }

    public BigDecimal getAverageRating() {
        return averageRating;
    }

    public Integer getTotalReviews() {
        return totalReviews;
    }

    public Integer getCompletedJobs() {
        return completedJobs;
    }

    public Boolean getIsAvailable() {
        return isAvailable;
    }
}
