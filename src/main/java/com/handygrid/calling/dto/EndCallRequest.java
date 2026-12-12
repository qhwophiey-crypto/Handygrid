package com.handygrid.calling.dto;

import jakarta.validation.constraints.Size;

/**
 * Owner: Member 9
 * Purpose: Optional request body for POST /api/calls/{publicId}/end — free-text end reason
 * capped to the calls.end_reason column (VARCHAR(40)).
 */
public class EndCallRequest {

    @Size(max = 40)
    private String reason;

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}