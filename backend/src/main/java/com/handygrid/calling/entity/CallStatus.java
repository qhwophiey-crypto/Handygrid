package com.handygrid.calling.entity;

/**
 * Owner: Member 9
 * Purpose: Maps calls.status ENUM('RINGING','ACCEPTED','REJECTED','MISSED','ENDED','FAILED') in V10.
 * Lifecycle: RINGING -> ACCEPTED | REJECTED | MISSED | ENDED (cancel while ringing);
 * ACCEPTED -> ENDED. FAILED is reserved for signaling failures (signaling task).
 */
public enum CallStatus {
    RINGING,
    ACCEPTED,
    REJECTED,
    MISSED,
    ENDED,
    FAILED
}