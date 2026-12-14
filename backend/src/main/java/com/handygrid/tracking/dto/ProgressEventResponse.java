package com.handygrid.tracking.dto;

import com.handygrid.tracking.entity.BookingProgressEvent;
import com.handygrid.tracking.entity.ProgressEventType;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Progress event visible to a booking participant. */
public class ProgressEventResponse {

    private Integer id;
    private Integer bookingId;
    private Integer actorId;
    private ProgressEventType eventType;
    private String note;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private LocalDateTime createdAt;

    public static ProgressEventResponse from(BookingProgressEvent event) {
        ProgressEventResponse response = new ProgressEventResponse();
        response.setId(event.getId());
        response.setBookingId(event.getBookingId());
        response.setActorId(event.getActorId());
        response.setEventType(event.getEventType());
        response.setNote(event.getNote());
        response.setLatitude(event.getLatitude());
        response.setLongitude(event.getLongitude());
        response.setCreatedAt(event.getCreatedAt());
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public Integer getActorId() { return actorId; }
    public void setActorId(Integer actorId) { this.actorId = actorId; }
    public ProgressEventType getEventType() { return eventType; }
    public void setEventType(ProgressEventType eventType) { this.eventType = eventType; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
