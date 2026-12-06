package com.handygrid.booking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/bookings/{id}/cancel. A reason is mandatory for every
 * cancellation so both parties and administrators can audit why a booking ended.
 */
public class CancelBookingRequest {

    @NotBlank(message = "reason is required to cancel a booking")
    @Size(max = 255, message = "reason must not exceed 255 characters")
    private String reason;

    public CancelBookingRequest() {
    }

    public CancelBookingRequest(String reason) {
        this.reason = reason;
    }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}
