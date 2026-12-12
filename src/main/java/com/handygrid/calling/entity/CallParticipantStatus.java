package com.handygrid.calling.entity;

/**
 * Owner: Member 9
 * Purpose: Maps call_participants.participant_status
 * ENUM('INVITED','RINGING','JOINED','DECLINED','LEFT') in V10. INVITED is the column
 * default, reserved for future async notification flows; this release starts rows at RINGING.
 */
public enum CallParticipantStatus {
    INVITED,
    RINGING,
    JOINED,
    DECLINED,
    LEFT
}