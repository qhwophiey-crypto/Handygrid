package com.handygrid.location.dto;

import com.handygrid.location.entity.LocationUpdate;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Location point visible to a booking participant. */
public class LocationResponse {

    private Integer id;
    private Integer sessionId;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private BigDecimal accuracyMeters;
    private BigDecimal speedMps;
    private BigDecimal headingDegrees;
    private LocalDateTime recordedAt;
    private LocalDateTime receivedAt;

    public static LocationResponse from(LocationUpdate update) {
        LocationResponse response = new LocationResponse();
        response.setId(update.getId());
        response.setSessionId(update.getSessionId());
        response.setLatitude(update.getLatitude());
        response.setLongitude(update.getLongitude());
        response.setAccuracyMeters(update.getAccuracyMeters());
        response.setSpeedMps(update.getSpeedMps());
        response.setHeadingDegrees(update.getHeadingDegrees());
        response.setRecordedAt(update.getRecordedAt());
        response.setReceivedAt(update.getReceivedAt());
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getSessionId() { return sessionId; }
    public void setSessionId(Integer sessionId) { this.sessionId = sessionId; }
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
    public LocalDateTime getReceivedAt() { return receivedAt; }
    public void setReceivedAt(LocalDateTime receivedAt) { this.receivedAt = receivedAt; }
}
