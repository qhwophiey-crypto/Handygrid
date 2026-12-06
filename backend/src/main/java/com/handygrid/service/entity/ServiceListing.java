package com.handygrid.service.entity;

import com.handygrid.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/**
 * Owner: Member 7
 * Purpose: JPA entity representing a provider service listing.
 *
 * Implemented as part of the booking foundation: bookings must reference a PUBLISHED
 * service, and INSTANT bookings additionally require instant_booking_enabled.
 * Column definitions follow docs/database/handygrid_db.sql (services), reconciled
 * through migrations V3/V10. pricing_type is FIXED in the current schema.
 */
@Entity
@Table(name = "services")
public class ServiceListing extends BaseEntity {

    @Column(name = "provider_id", nullable = false)
    private Integer providerId;

    @Column(name = "category_id", nullable = false)
    private Integer categoryId;

    @Column(name = "title", nullable = false, length = 150)
    private String title;

    @Column(name = "slug", nullable = false, unique = true, length = 190)
    private String slug;

    @Column(name = "description", nullable = false, columnDefinition = "TEXT")
    private String description;

    /** ON_SITE, CUSTOMER_LOCATION, REMOTE, BOTH. */
    @Column(name = "service_mode", nullable = false, length = 30)
    private String serviceMode = "CUSTOMER_LOCATION";

    /** Currently only FIXED. */
    @Column(name = "pricing_type", nullable = false, length = 20)
    private String pricingType = "FIXED";

    @Column(name = "base_price", precision = 10, scale = 2)
    private BigDecimal basePrice;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "GHS";

    @Column(name = "estimated_duration_minutes")
    private Integer estimatedDurationMinutes;

    @Column(name = "instant_booking_enabled", nullable = false)
    private Boolean instantBookingEnabled = Boolean.FALSE;

    /** DRAFT, PENDING_REVIEW, PUBLISHED, PAUSED, REJECTED, ARCHIVED. */
    @Column(name = "status", nullable = false, length = 30)
    private String status = "DRAFT";

    @PrePersist
    @Override
    protected void onCreate() {
        super.onCreate();
        if (this.serviceMode == null || this.serviceMode.isBlank()) {
            this.serviceMode = "CUSTOMER_LOCATION";
        }
        if (this.pricingType == null || this.pricingType.isBlank()) {
            this.pricingType = "FIXED";
        }
        if (this.currency == null || this.currency.isBlank()) {
            this.currency = "GHS";
        }
        if (this.instantBookingEnabled == null) {
            this.instantBookingEnabled = Boolean.FALSE;
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "DRAFT";
        }
    }

    @PreUpdate
    @Override
    protected void onUpdate() {
        super.onUpdate();
    }

    public boolean isPublished() {
        return "PUBLISHED".equalsIgnoreCase(status);
    }

    public Integer getProviderId() { return providerId; }
    public void setProviderId(Integer providerId) { this.providerId = providerId; }
    public Integer getCategoryId() { return categoryId; }
    public void setCategoryId(Integer categoryId) { this.categoryId = categoryId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getServiceMode() { return serviceMode; }
    public void setServiceMode(String serviceMode) { this.serviceMode = serviceMode; }
    public String getPricingType() { return pricingType; }
    public void setPricingType(String pricingType) { this.pricingType = pricingType; }
    public BigDecimal getBasePrice() { return basePrice; }
    public void setBasePrice(BigDecimal basePrice) { this.basePrice = basePrice; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public Integer getEstimatedDurationMinutes() { return estimatedDurationMinutes; }
    public void setEstimatedDurationMinutes(Integer estimatedDurationMinutes) { this.estimatedDurationMinutes = estimatedDurationMinutes; }
    public Boolean getInstantBookingEnabled() { return instantBookingEnabled; }
    public void setInstantBookingEnabled(Boolean instantBookingEnabled) { this.instantBookingEnabled = instantBookingEnabled; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
