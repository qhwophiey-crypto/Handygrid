package com.handygrid.booking.dto;

import com.handygrid.booking.entity.BookingStatusHistory;
import java.time.LocalDateTime;

/**
 * Response body for GET /api/bookings/{id}/history entries. Actor names are resolved
 * by the service so clients can show who performed each transition.
 */
public class BookingStatusHistoryResponse {

    private Integer id;
    private Integer bookingId;
    private String oldStatus;
    private String newStatus;
    private Integer changedBy;
    private String changedByName;
    private String reason;
    private LocalDateTime createdAt;

    public static BookingStatusHistoryResponse from(BookingStatusHistory history, String changedByName) {
        BookingStatusHistoryResponse dto = new BookingStatusHistoryResponse();
        dto.setId(history.getId());
        dto.setBookingId(history.getBookingId());
        dto.setOldStatus(history.getOldStatus());
        dto.setNewStatus(history.getNewStatus());
        dto.setChangedBy(history.getChangedBy());
        dto.setChangedByName(changedByName);
        dto.setReason(history.getReason());
        dto.setCreatedAt(history.getCreatedAt());
        return dto;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }
    public String getOldStatus() { return oldStatus; }
    public void setOldStatus(String oldStatus) { this.oldStatus = oldStatus; }
    public String getNewStatus() { return newStatus; }
    public void setNewStatus(String newStatus) { this.newStatus = newStatus; }
    public Integer getChangedBy() { return changedBy; }
    public void setChangedBy(Integer changedBy) { this.changedBy = changedBy; }
    public String getChangedByName() { return changedByName; }
    public void setChangedByName(String changedByName) { this.changedByName = changedByName; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
