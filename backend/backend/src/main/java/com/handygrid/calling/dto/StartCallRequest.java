package com.handygrid.calling.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Owner: Member 9
 * Purpose: Request body for POST /api/calls — the conversation to ring.
 */
public class StartCallRequest {

    @NotNull
    private Integer conversationId;

    public Integer getConversationId() { return conversationId; }
    public void setConversationId(Integer conversationId) { this.conversationId = conversationId; }
}