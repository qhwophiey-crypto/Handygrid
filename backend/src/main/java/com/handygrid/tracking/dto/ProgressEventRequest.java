package com.handygrid.tracking.dto;

import com.handygrid.tracking.entity.ProgressEventType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** Request body for a booking progress event. */
public class ProgressEventRequest {

    @NotNull(message = "eventType is required")
    private ProgressEventType eventType;

    @Size(max = 255, message = "note must not exceed 255 characters")
    private String note;

    @DecimalMin(value = "-90", message = "latitude must be at least -90")
    @DecimalMax(value = "90", message = "latitude must not exceed 90")
    private BigDecimal latitude;

    @DecimalMin(value = "-180", message = "longitude must be at least -180")
    @DecimalMax(value = "180", message = "longitude must not exceed 180")
    private BigDecimal longitude;

    public ProgressEventType getEventType() { return eventType; }
    public void setEventType(ProgressEventType eventType) { this.eventType = eventType; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }
}
