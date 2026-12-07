package com.handygrid.messaging.entity;

/**
 * Owner: Member 9
 * Purpose: Message categories matching V10 messages.message_type
 * ENUM('TEXT','IMAGE','FILE','SYSTEM'). The current release sends TEXT and SYSTEM
 * only; IMAGE/FILE stay reserved until a file-storage service exists.
 */
public enum MessageType {
    TEXT,
    IMAGE,
    FILE,
    SYSTEM
}