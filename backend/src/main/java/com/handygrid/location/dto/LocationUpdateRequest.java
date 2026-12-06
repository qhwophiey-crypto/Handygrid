package com.handygrid.location.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Request body for a provider location update. */
public class LocationUpdateRequest {

    @NotNull(message = "latitude is required")
    @DecimalMin(value = "-90", message = "latitude must be at least -90")
    @DecimalMax(value = "90", message = "latitude must not exceed 90")
    private BigDecimal latitude;

    @NotNull(message = "longitude is required")
    @DecimalMin(value = "-180", message = "longitude must be at least -180")
    @DecimalMax(value = "180", message = "longitude must not exceed 180")
    private BigDecimal longitude;

    @DecimalMin(value = "0", message = "accuracyMeters cannot be negative")
    @DecimalMax(value = "999999.99", message = "accuracyMeters must not exceed 999999.99")
    private BigDecimal accuracyMeters;

    @DecimalMin(value = "0", message = "speedMps cannot be negative")
    @DecimalMax(value = "999999.99", message = "speedMps must not exceed 999999.99")
    private BigDecimal speedMps;

    @DecimalMin(value = "0", message = "headingDegrees must be at least 0")
    @DecimalMax(value = "360", inclusive = false, message = "headingDegrees must be less than 360")
    private BigDecimal headingDegrees;

    private LocalDateTime recordedAt;

    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }
    public BigDecimal getAccuracyMeters() { return accuracyMeters; }
    public void setAccuracyMeters(BigDecimal accuracyMeters) { this.accuracyMeters = accuracyMeters; }
    public BigDecimal getSpeedMps() { return speedMps; }
    public void setSpeedMps(BigDecimal speedMps) { this.speedMps = speedMps; }
    public BigDecimal getHeadingDegrees() { return headingDegrees; }
    public void setHeadingDegrees(BigDecimal headingDegrees) { this.headingDegrees = headingDegrees; }
    public LocalDateTime getRecordedAt() { return recordedAt; }
    public void setRecordedAt(LocalDateTime recordedAt) { this.recordedAt = recordedAt; }
}
