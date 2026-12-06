package com.handygrid.location.dto;

import com.handygrid.location.entity.LocationSession;
import com.handygrid.location.entity.LocationSessionStatus;
import java.time.LocalDateTime;

/** Location-sharing session visible to a booking participant. */
public class LocationSessionResponse {

    private Integer id;
    private Integer bookingId;
    private Integer providerId;
    private Integer startedBy;
    private LocationSessionStatus status;
    private LocalDateTime sharingStartedAt;
    private LocalDateTime sharingEndedAt;
    private LocalDateTime lastUpdateAt;

    public static LocationSessionResponse from(LocationSession session) {
        LocationSessionResponse response = new LocationSessionResponse();
        response.setId(session.getId());
        response.setBookingId(session.getBookingId());
        response.setProviderId(session.getProviderId());
        response.setStartedBy(session.getStartedBy());
        response.setStatus(session.getStatus());
        response.setSharingStartedAt(session.getSharingStartedAt());
        response.setSharingEndedAt(session.getSharingEndedAt());
        response.setLastUpdateAt(session.getLastUpdateAt());
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public Integer getProviderId() { return providerId; }
    public void setProviderId(Integer providerId) { this.providerId = providerId; }
    public Integer getStartedBy() { return startedBy; }
    public void setStartedBy(Integer startedBy) { this.startedBy = startedBy; }
    public LocationSessionStatus getStatus() { return status; }
    public void setStatus(LocationSessionStatus status) { this.status = status; }
    public LocalDateTime getSharingStartedAt() { return sharingStartedAt; }
    public void setSharingStartedAt(LocalDateTime sharingStartedAt) { this.sharingStartedAt = sharingStartedAt; }
    public LocalDateTime getSharingEndedAt() { return sharingEndedAt; }
    public void setSharingEndedAt(LocalDateTime sharingEndedAt) { this.sharingEndedAt = sharingEndedAt; }
    public LocalDateTime getLastUpdateAt() { return lastUpdateAt; }
    public void setLastUpdateAt(LocalDateTime lastUpdateAt) { this.lastUpdateAt = lastUpdateAt; }
}
