package com.handygrid.location.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

/** Active booking journey tracking session (table location_sessions). */
@Entity
@Table(name = "location_sessions")
public class LocationSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "booking_id", nullable = false)
    private Integer bookingId;

    @Column(name = "provider_id", nullable = false)
    private Integer providerId;

    @Column(name = "started_by", nullable = false)
    private Integer startedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private LocationSessionStatus status = LocationSessionStatus.ACTIVE;

    @Column(name = "sharing_started_at", nullable = false, updatable = false)
    private LocalDateTime sharingStartedAt;

    @Column(name = "sharing_ended_at")
    private LocalDateTime sharingEndedAt;

    @Column(name = "last_update_at")
    private LocalDateTime lastUpdateAt;

    @PrePersist
    protected void onCreate() {
        if (sharingStartedAt == null) {
            sharingStartedAt = LocalDateTime.now(ZoneOffset.UTC);
        }
    }

    public Integer getId() { return id; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public Integer getProviderId() { return providerId; }
    public void setProviderId(Integer providerId) { this.providerId = providerId; }
    public Integer getStartedBy() { return startedBy; }
    public void setStartedBy(Integer startedBy) { this.startedBy = startedBy; }
    public LocationSessionStatus getStatus() { return status; }
    public void setStatus(LocationSessionStatus status) { this.status = status; }
    public LocalDateTime getSharingStartedAt() { return sharingStartedAt; }
    public LocalDateTime getSharingEndedAt() { return sharingEndedAt; }
    public void setSharingEndedAt(LocalDateTime sharingEndedAt) { this.sharingEndedAt = sharingEndedAt; }
    public LocalDateTime getLastUpdateAt() { return lastUpdateAt; }
    public void setLastUpdateAt(LocalDateTime lastUpdateAt) { this.lastUpdateAt = lastUpdateAt; }
}