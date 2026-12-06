package com.handygrid.messaging.dto;

import com.handygrid.messaging.entity.Message;
import java.time.LocalDateTime;

/**
 * Response body for a single message. Exposes the message type as a plain string
 * and omits deleted_at: deleted messages are filtered out by the repository
 * queries and never returned.
 */
public class MessageResponse {

    private Integer id;
    private Integer conversationId;
    private Integer senderId;
    private String messageType;
    private String messageText;
    private LocalDateTime sentAt;
    private LocalDateTime editedAt;

    public static MessageResponse from(Message message) {
        MessageResponse response = new MessageResponse();
        response.setId(message.getId());
        response.setConversationId(message.getConversationId());
        response.setSenderId(message.getSenderId());
        response.setMessageType(message.getMessageType() != null ? message.getMessageType().name() : null);
        response.setMessageText(message.getMessageText());
        response.setSentAt(message.getSentAt());
        response.setEditedAt(message.getEditedAt());
        return response;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getConversationId() { return conversationId; }
    public void setConversationId(Integer conversationId) { this.conversationId = conversationId; }

    public Integer getSenderId() { return senderId; }
    public void setSenderId(Integer senderId) { this.senderId = senderId; }

    public String getMessageType() { return messageType; }
    public void setMessageType(String messageType) { this.messageType = messageType; }

    public String getMessageText() { return messageText; }
    public void setMessageText(String messageText) { this.messageText = messageText; }

    public LocalDateTime getSentAt() { return sentAt; }
    public void setSentAt(LocalDateTime sentAt) { this.sentAt = sentAt; }

    public LocalDateTime getEditedAt() { return editedAt; }
    public void setEditedAt(LocalDateTime editedAt) { this.editedAt = editedAt; }
}