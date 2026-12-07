package com.handygrid.calling.entity;

/**
 * Owner: Member 9
 * Purpose: Maps calls.call_type ENUM('AUDIO') in V10. Audio-only is schema-enforced;
 * VIDEO would be a deliberate migration later, so the enum mirrors the column exactly.
 */
public enum CallType {
    AUDIO
}