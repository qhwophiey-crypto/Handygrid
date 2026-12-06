package com.handygrid.calling.dto;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * Owner: Member 9
 * Purpose: Inbound WebRTC signaling message published to /app/calls/{publicId}/signal.
 * type is a CallEventType name restricted to OFFER_CREATED | ANSWER_CREATED | ICE_CANDIDATE;
 * payload is the untouched WebRTC description or ICE candidate object, relayed verbatim.
 */
public class CallSignalRequest {

    private String type;
    private JsonNode payload;

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public JsonNode getPayload() { return payload; }
    public void setPayload(JsonNode payload) { this.payload = payload; }
}