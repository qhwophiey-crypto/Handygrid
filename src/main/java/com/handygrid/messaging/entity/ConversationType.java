package com.handygrid.messaging.entity;

/**
 * Owner: Member 9
 * Purpose: Conversation categories matching V10 conversations.conversation_type
 * ENUM('BOOKING','GENERAL_SUPPORT'). GENERAL_SUPPORT is reserved for future
 * platform-support threads; the current release only creates BOOKING conversations.
 */
public enum ConversationType {
    BOOKING,
    GENERAL_SUPPORT
}