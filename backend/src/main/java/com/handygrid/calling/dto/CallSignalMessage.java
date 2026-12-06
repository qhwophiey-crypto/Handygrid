package com.handygrid.calling.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.handygrid.calling.entity.CallEventType;
import com.handygrid.calling.entity.CallSession;
import java.time.LocalDateTime;

/**
 * Owner: Member 9
 * Purpose: Outbound WebSocket message pushed to /user/{email}/queue/calls — either a
 * relayed WebRTC signal (payload present) or a call lifecycle notification (payload null).
 * One shape so clients can switch purely on type.
 */
public class CallSignalMessage {

    private String publicId;
    private Integer callId;
    private String type;
    private Integer fromUserId;
    private String callStatus;
    private JsonNode payload;
    private LocalDateTime sentAt;

    public static CallSignalMessage signal(CallSession call, CallEventType eventType,
                                           Integer fromUserId, JsonNode payload) {
        CallSignalMessage message = new CallSignalMessage();
        message.setPublicId(call.getPublicId());
        message.setCallId(call.getId());
        message.setType(eventType.name());
        message.setFromUserId(fromUserId);
        message.setCallStatus(call.getStatus().name());
        message.setPayload(payload);
        message.setSentAt(LocalDateTime.now());
        return message;
    }

    public static CallSignalMessage lifecycle(CallSession call, CallEventType eventType, Integer actorId) {
        CallSignalMessage message = new CallSignalMessage();
        message.setPublicId(call.getPublicId());
        message.setCallId(call.getId());
        message.setType(eventType.name());
        message.setFromUserId(actorId);
        message.setCallStatus(call.getStatus().name());
        message.setPayload(null);
        message.setSentAt(LocalDateTime.now());
        return message;
    }

    public String getPublicId() { return publicId; }
    public void setPublicId(String publicId) { this.publicId = publicId; }
    public Integer getCallId() { return callId; }
    public void setCallId(Integer callId) { this.callId = callId; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public Integer getFromUserId() { return fromUserId; }
    public void setFromUserId(Integer fromUserId) { this.fromUserId = fromUserId; }
    public String getCallStatus() { return callStatus; }
    public void setCallStatus(String callStatus) { this.callStatus = callStatus; }
    public JsonNode getPayload() { return payload; }
    public void setPayload(JsonNode payload) { this.payload = payload; }
    public LocalDateTime getSentAt() { return sentAt; }
    public void setSentAt(LocalDateTime sentAt) { this.sentAt = sentAt; }
}