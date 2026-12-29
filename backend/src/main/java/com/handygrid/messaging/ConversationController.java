package com.handygrid.messaging;

import com.handygrid.common.ApiResponse;
import com.handygrid.messaging.dto.ConversationDetailResponse;
import com.handygrid.messaging.dto.ConversationSummaryResponse;
import com.handygrid.messaging.dto.MessagePageResponse;
import com.handygrid.messaging.dto.MessageResponse;
import com.handygrid.messaging.dto.SendMessageRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 9
 * Purpose: REST endpoints for conversations and messages. All endpoints require
 * authentication; participant/admin authorization is enforced in
 * MessagingService and ConversationQueryService.
 *
 * Endpoints:
 * - GET  /api/conversations/me                  chat list with unread counts
 * - GET  /api/conversations/{id}                detail incl. participants
 * - GET  /api/conversations/{id}/messages       paged history (oldest first)
 * - POST /api/conversations/{id}/messages       send (screens phone numbers)
 * - POST /api/conversations/{id}/read           mark read (no body needed)
 * - GET  /api/conversations/{id}/unread-count   unread counter for the caller
 * - POST /api/bookings/{bookingId}/conversation get-or-create (customer/provider only)
 */
@RestController
@RequestMapping({"/api", "/api/v1"})
public class ConversationController {

    private final MessagingService messagingService;
    private final ConversationQueryService conversationQueryService;

    public ConversationController(MessagingService messagingService,
                                  ConversationQueryService conversationQueryService) {
        this.messagingService = messagingService;
        this.conversationQueryService = conversationQueryService;
    }

    @GetMapping("/conversations/me")
    public ResponseEntity<ApiResponse<List<ConversationSummaryResponse>>> listMyConversations(
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok("Conversations retrieved successfully",
                conversationQueryService.listConversationsForUser(authentication)));
    }

    @GetMapping("/conversations/{id}")
    public ResponseEntity<ApiResponse<ConversationDetailResponse>> getConversation(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Conversation retrieved successfully",
                conversationQueryService.getConversationDetail(authentication, id)));
    }

    @GetMapping("/conversations/{id}/messages")
    public ResponseEntity<ApiResponse<MessagePageResponse>> getMessages(
            Authentication authentication,
            @PathVariable Integer id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok("Messages retrieved successfully",
                MessagePageResponse.from(messagingService.getMessages(authentication, id, page, size))));
    }

    @PostMapping("/conversations/{id}/messages")
    public ResponseEntity<ApiResponse<MessageResponse>> sendMessage(
            Authentication authentication,
            @PathVariable Integer id,
            @Valid @RequestBody SendMessageRequest request) {
        MessageResponse message = MessageResponse.from(
                messagingService.sendMessage(authentication, id, request.getMessageText()));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Message sent", message));
    }

    @PostMapping("/conversations/{id}/read")
    public ResponseEntity<ApiResponse<Void>> markConversationRead(
            Authentication authentication,
            @PathVariable Integer id) {
        messagingService.markConversationRead(authentication, id);
        return ResponseEntity.ok(ApiResponse.okMessage("Conversation marked as read"));
    }

    @GetMapping("/conversations/{id}/unread-count")
    public ResponseEntity<ApiResponse<Long>> countUnreadMessages(
            Authentication authentication,
            @PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok("Unread count retrieved successfully",
                messagingService.countUnreadMessages(authentication, id)));
    }

    @PostMapping("/bookings/{bookingId}/conversation")
    public ResponseEntity<ApiResponse<ConversationDetailResponse>> getOrCreateBookingConversation(
            Authentication authentication,
            @PathVariable Integer bookingId) {
        var conversation = messagingService.getOrCreateConversationForBooking(authentication, bookingId);
        ConversationDetailResponse detail = conversationQueryService
                .getConversationDetail(authentication, conversation.getId());
        return ResponseEntity.ok(ApiResponse.ok("Conversation ready", detail));
    }
}