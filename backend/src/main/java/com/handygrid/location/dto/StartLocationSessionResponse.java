package com.handygrid.location.dto;

import com.handygrid.location.entity.LocationSession;
import com.handygrid.location.entity.LocationSessionStatus;
import java.time.LocalDateTime;

/** Response returned when a provider starts sharing a booking's location. */
public class StartLocationSessionResponse {

    private Integer id;
    private Integer bookingId;
    private Integer providerId;
    private LocationSessionStatus status;
    private LocalDateTime sharingStartedAt;

    public static StartLocationSessionResponse from(LocationSession session) {
        StartLocationSessionResponse response = new StartLocationSessionResponse();
        response.setId(session.getId());
        response.setBookingId(session.getBookingId());
        response.setProviderId(session.getProviderId());
        response.setStatus(session.getStatus());
        response.setSharingStartedAt(session.getSharingStartedAt());
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public Integer getProviderId() { return providerId; }
    public void setProviderId(Integer providerId) { this.providerId = providerId; }
    public LocationSessionStatus getStatus() { return status; }
    public void setStatus(LocationSessionStatus status) { this.status = status; }
    public LocalDateTime getSharingStartedAt() { return sharingStartedAt; }
    public void setSharingStartedAt(LocalDateTime sharingStartedAt) { this.sharingStartedAt = sharingStartedAt; }
}
