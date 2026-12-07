package com.handygrid.messaging.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/conversations/{id}/messages. Length bounds mirror
 * MessagingService.MAX_MESSAGE_LENGTH (1-5000 characters). Phone-number screening
 * is a business rule and therefore lives in MessagingService, not in validation.
 */
public class SendMessageRequest {

    @NotBlank(message = "messageText is required")
    @Size(max = 5000, message = "messageText must not exceed 5000 characters")
    private String messageText;

    public SendMessageRequest() {
    }

    public SendMessageRequest(String messageText) {
        this.messageText = messageText;
    }

    public String getMessageText() { return messageText; }
    public void setMessageText(String messageText) { this.messageText = messageText; }
}