package com.handygrid.calling;

import com.handygrid.calling.dto.CallSignalRequest;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

import java.security.Principal;

/**
 * Owner: Member 9
 * Purpose: STOMP WebSocket controller for WebRTC call signaling. Clients publish offers,
 * answers, and ICE candidates to /app/calls/{publicId}/signal; CallSignalingService relays
 * each to the other call participants on /user/{email}/queue/calls and records it in
 * call_events. WebRTC media stays peer-to-peer — the server only relays.
 */
@Controller
public class WebSocketSignalingController {

    private final CallSignalingService callSignalingService;

    public WebSocketSignalingController(CallSignalingService callSignalingService) {
        this.callSignalingService = callSignalingService;
    }

    @MessageMapping("/calls/{publicId}/signal")
    public void relaySignal(@DestinationVariable String publicId,
                            @Payload CallSignalRequest request,
                            Principal principal) {
        callSignalingService.relaySignal(principal, publicId, request);
    }
}