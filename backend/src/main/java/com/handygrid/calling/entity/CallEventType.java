package com.handygrid.calling.entity;

/**
 * Owner: Member 9
 * Purpose: Maps call_events.event_type
 * ENUM('CALL_CREATED','CALL_ACCEPTED','CALL_REJECTED','CALL_ENDED','OFFER_CREATED','ANSWER_CREATED','ICE_CANDIDATE')
 * in V10 — lifecycle events here, WebRTC relay events from the signaling controller next task.
 */
public enum CallEventType {
    CALL_CREATED,
    CALL_ACCEPTED,
    CALL_REJECTED,
    CALL_ENDED,
    OFFER_CREATED,
    ANSWER_CREATED,
    ICE_CANDIDATE
}