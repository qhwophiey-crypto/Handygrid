package com.handygrid.calling;
import com.handygrid.calling.entity.CallSession;

import com.handygrid.calling.dto.CallResponse;
import com.handygrid.calling.dto.EndCallRequest;
import com.handygrid.calling.dto.StartCallRequest;
import com.handygrid.common.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Owner: Member 9
 * Purpose: REST endpoints for initiating, accepting, rejecting, and ending audio-only call
 * sessions, plus per-conversation call history. All access control lives in CallService;
 * lifecycle notifications to the other participant are pushed by CallService itself.
 */
@RestController
@RequestMapping("/api")
public class CallController {

    private final CallService callService;

    public CallController(CallService callService) {
        this.callService = callService;
    }

    @PostMapping("/calls")
    public ResponseEntity<ApiResponse<CallResponse>> startCall(Authentication authentication,
                                                               @Valid @RequestBody StartCallRequest request) {
        CallSession call = callService.startCall(authentication, request.getConversationId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Call started", CallResponse.from(call)));
    }

    @GetMapping("/calls/{publicId}")
    public ApiResponse<CallResponse> getCall(Authentication authentication,
                                             @PathVariable String publicId) {
        return ApiResponse.ok("Call loaded", CallResponse.from(callService.getCallForUser(authentication, publicId)));
    }

    @PostMapping("/calls/{publicId}/accept")
    public ApiResponse<CallResponse> acceptCall(Authentication authentication,
                                                @PathVariable String publicId) {
        return ApiResponse.ok("Call accepted", CallResponse.from(callService.acceptCall(authentication, publicId)));
    }

    @PostMapping("/calls/{publicId}/reject")
    public ApiResponse<CallResponse> rejectCall(Authentication authentication,
                                                @PathVariable String publicId) {
        return ApiResponse.ok("Call rejected", CallResponse.from(callService.rejectCall(authentication, publicId)));
    }

    @PostMapping("/calls/{publicId}/end")
    public ApiResponse<CallResponse> endCall(Authentication authentication,
                                             @PathVariable String publicId,
                                             @Valid @RequestBody(required = false) EndCallRequest request) {
        String reason = request == null ? null : request.getReason();
        return ApiResponse.ok("Call ended", CallResponse.from(callService.endCall(authentication, publicId, reason)));
    }

    @GetMapping("/conversations/{conversationId}/calls")
    public ApiResponse<List<CallResponse>> getCallHistory(Authentication authentication,
                                                          @PathVariable Integer conversationId) {
        List<CallResponse> calls = callService.getCallHistory(authentication, conversationId).stream()
                .map(CallResponse::from)
                .toList();
        return ApiResponse.ok("Call history loaded", calls);
    }
}