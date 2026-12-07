package com.handygrid.booking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/bookings/{id}/reject. The provider must state a reason;
 * it is stored on the booking request response and in booking status history.
 */
public class RejectBookingRequest {

    @NotBlank(message = "reason is required to reject a booking request")
    @Size(max = 255, message = "reason must not exceed 255 characters")
    private String reason;

    public RejectBookingRequest() {
    }

    public RejectBookingRequest(String reason) {
        this.reason = reason;
    }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}
