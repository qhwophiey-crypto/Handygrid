package com.handygrid.notification;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.common.ApiResponse;
import com.handygrid.notification.entity.Notification;
import com.handygrid.user.entity.User;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 1 & Member 9
 * Purpose: REST endpoints for listing and marking in-app notifications as read.
 */
@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final CurrentUserResolver currentUserResolver;

    public NotificationController(NotificationService notificationService, CurrentUserResolver currentUserResolver) {
        this.notificationService = notificationService;
        this.currentUserResolver = currentUserResolver;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> listNotifications(
            Authentication authentication,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        User user = currentUserResolver.requireUser(authentication);
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize);
        Page<Notification> result = notificationService.listForUser(user.getId(), pageable);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", result.getContent().stream().map(this::toMap).toList());
        data.put("page", result.getNumber());
        data.put("size", result.getSize());
        data.put("totalElements", result.getTotalElements());
        data.put("totalPages", result.getTotalPages());
        data.put("unreadCount", notificationService.unreadCount(user.getId()));
        return ApiResponse.ok("Notifications retrieved", data);
    }

    @GetMapping("/unread-count")
    public ApiResponse<Map<String, Object>> unreadCount(Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        return ApiResponse.ok(Map.of("unreadCount", notificationService.unreadCount(user.getId())));
    }

    @PatchMapping("/{id}/read")
    public ApiResponse<Map<String, Object>> markRead(Authentication authentication, @PathVariable Integer id) {
        User user = currentUserResolver.requireUser(authentication);
        Notification notification = notificationService.markRead(user.getId(), id);
        return ApiResponse.ok("Notification marked as read", toMap(notification));
    }

    @PatchMapping("/read-all")
    public ApiResponse<Map<String, Object>> markAllRead(Authentication authentication) {
        User user = currentUserResolver.requireUser(authentication);
        int updated = notificationService.markAllRead(user.getId());
        return ApiResponse.ok("Notifications marked as read", Map.of("updated", updated));
    }

    private Map<String, Object> toMap(Notification notification) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", notification.getId());
        map.put("type", notification.getNotificationType());
        map.put("title", notification.getTitle());
        map.put("message", notification.getMessage());
        map.put("payload", notification.getPayload());
        map.put("read", notification.isRead());
        map.put("readAt", notification.getReadAt());
        map.put("createdAt", notification.getCreatedAt());
        return map;
    }
}
