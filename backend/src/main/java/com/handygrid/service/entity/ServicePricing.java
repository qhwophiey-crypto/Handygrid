package com.handygrid.service.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/**
 * Owner: Member 7 / Member 8
 * Purpose: JPA entity for a priced service option (service_pricing) that bookings
 * reference for server-side price calculation.
 *
 * IMPORTANT: this entity maps exactly the service_pricing table created by migration
 * V9__booking_management.sql (and identically by V3 for fresh installations). That table
 * has no created_at/updated_at columns, so this entity deliberately does NOT extend
 * BaseEntity. Bookings snapshot the price at creation time; later pricing changes must
 * not mutate existing bookings.
 */
@Entity
@Table(name = "service_pricing")
public class ServicePricing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "service_id", nullable = false)
    private Integer serviceId;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "description", length = 100)
    private String description;

    @Column(name = "price", nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    // VARCHAR(3) after V10 reconcile (originally CHAR(3) in V9): CHAR reports
    // Types#CHAR on MySQL but Types#VARCHAR on MariaDB-compatible drivers.
    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "GHS";

    @Column(name = "unit_label", length = 15)
    private String unitLabel;

    @Column(name = "estimated_duration_minutes")
    private Integer estimatedDurationMinutes;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = Boolean.TRUE;

    @PrePersist
    protected void onCreate() {
        if (this.currency == null || this.currency.isBlank()) {
            this.currency = "GHS";
        }
        if (this.isActive == null) {
            this.isActive = Boolean.TRUE;
        }
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getServiceId() { return serviceId; }
    public void setServiceId(Integer serviceId) { this.serviceId = serviceId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getUnitLabel() { return unitLabel; }
    public void setUnitLabel(String unitLabel) { this.unitLabel = unitLabel; }
    public Integer getEstimatedDurationMinutes() { return estimatedDurationMinutes; }
    public void setEstimatedDurationMinutes(Integer estimatedDurationMinutes) { this.estimatedDurationMinutes = estimatedDurationMinutes; }
    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }
}
