package com.handygrid.provider.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/**
 * Owner: Member 7
 * Purpose: JPA entity representing a service provider profile and verification status.
 *
 * Implemented as part of the booking foundation: booking creation must verify that the
 * provider is APPROVED, publicly visible and available before a booking is accepted.
 * Column definitions follow docs/database/handygrid_db.sql (provider_profiles),
 * reconciled through migrations V2/V10. Enum-like columns map to String, following the
 * existing project convention (see User.accountStatus).
 */
@Entity
@Table(name = "provider_profiles")
public class ProviderProfile extends BaseEntity {

    @Column(name = "user_id", nullable = false, unique = true)
    private Integer userId;

    @Column(name = "display_name", nullable = false, length = 120)
    private String displayName;

    @Column(name = "headline", length = 160)
    private String headline;

    @Column(name = "biography", columnDefinition = "TEXT")
    private String biography;

    @Column(name = "provider_type", nullable = false, length = 20)
    private String providerType = "INDIVIDUAL";

    @Column(name = "business_name", length = 160)
    private String businessName;

    @Column(name = "years_experience")
    private Integer yearsExperience;

    @Column(name = "average_rating", nullable = false, precision = 10, scale = 2)
    private BigDecimal averageRating = BigDecimal.ZERO;

    @Column(name = "total_reviews", nullable = false)
    private Integer totalReviews = 0;

    @Column(name = "completed_jobs", nullable = false)
    private Integer completedJobs = 0;

    /** NOT_SUBMITTED, PENDING, APPROVED, REJECTED, SUSPENDED. */
    @Column(name = "verification_status", nullable = false, length = 30)
    private String verificationStatus = "NOT_SUBMITTED";

    /** DRAFT, PUBLIC, HIDDEN. */
    @Column(name = "profile_visibility", nullable = false, length = 20)
    private String profileVisibility = "DRAFT";

    @Column(name = "is_available", nullable = false)
    private Boolean isAvailable = Boolean.TRUE;

    @PrePersist
    @Override
    protected void onCreate() {
        super.onCreate();
        if (this.providerType == null || this.providerType.isBlank()) {
            this.providerType = "INDIVIDUAL";
        }
        if (this.verificationStatus == null || this.verificationStatus.isBlank()) {
            this.verificationStatus = "NOT_SUBMITTED";
        }
        if (this.profileVisibility == null || this.profileVisibility.isBlank()) {
            this.profileVisibility = "DRAFT";
        }
    }

    @PreUpdate
    @Override
    protected void onUpdate() {
        super.onUpdate();
    }

    /** Convenience check used by booking validation: a provider is bookable only when approved. */
    public boolean isApprovedProvider() {
        return "APPROVED".equalsIgnoreCase(verificationStatus)
                && "PUBLIC".equalsIgnoreCase(profileVisibility);
    }

    public Integer getUserId() { return userId; }
    public void setUserId(Integer userId) { this.userId = userId; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getHeadline() { return headline; }
    public void setHeadline(String headline) { this.headline = headline; }
    public String getBiography() { return biography; }
    public void setBiography(String biography) { this.biography = biography; }
    public String getProviderType() { return providerType; }
    public void setProviderType(String providerType) { this.providerType = providerType; }
    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }
    public Integer getYearsExperience() { return yearsExperience; }
    public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }
    public BigDecimal getAverageRating() { return averageRating; }
    public void setAverageRating(BigDecimal averageRating) { this.averageRating = averageRating; }
    public Integer getTotalReviews() { return totalReviews; }
    public void setTotalReviews(Integer totalReviews) { this.totalReviews = totalReviews; }
    public Integer getCompletedJobs() { return completedJobs; }
    public void setCompletedJobs(Integer completedJobs) { this.completedJobs = completedJobs; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    public String getProfileVisibility() { return profileVisibility; }
    public void setProfileVisibility(String profileVisibility) { this.profileVisibility = profileVisibility; }
    public Boolean getIsAvailable() { return isAvailable; }
    public void setIsAvailable(Boolean isAvailable) { this.isAvailable = isAvailable; }
}
