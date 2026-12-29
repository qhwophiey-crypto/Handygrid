package com.handygrid.notification;

import com.handygrid.apiv1.BrevoEmailService;
import com.handygrid.apiv1.SmsOtpSender;
import com.handygrid.notification.entity.Notification;
import com.handygrid.notification.entity.NotificationPreference;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 1 & Member 9
 * Purpose: In-app and external notification dispatch across booking, payment, and verification events.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final int MAX_EXTERNAL_ATTEMPTS = 3;
    private static final long RETRY_BACKOFF_MS = 200L;

    private final NotificationRepository notificationRepository;
    private final NotificationPreferenceRepository preferenceRepository;
    private final UserRepository userRepository;
    private final BrevoEmailService brevoEmailService;
    private final SmsOtpSender smsOtpSender;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String mailFrom;
    private final boolean logCodes;

    public NotificationService(
            NotificationRepository notificationRepository,
            NotificationPreferenceRepository preferenceRepository,
            UserRepository userRepository,
            BrevoEmailService brevoEmailService,
            SmsOtpSender smsOtpSender,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail-from:no-reply@handygrid.gh}") String mailFrom,
            @Value("${app.otp.log-codes:false}") boolean logCodes) {
        this.notificationRepository = notificationRepository;
        this.preferenceRepository = preferenceRepository;
        this.userRepository = userRepository;
        this.brevoEmailService = brevoEmailService;
        this.smsOtpSender = smsOtpSender;
        this.mailSenderProvider = mailSenderProvider;
        this.mailFrom = mailFrom;
        this.logCodes = logCodes;
    }

    // ------------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public Page<Notification> listForUser(Integer userId, Pageable pageable) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
    }

    @Transactional(readOnly = true)
    public long unreadCount(Integer userId) {
        return notificationRepository.countByUserIdAndReadAtIsNull(userId);
    }

    // ----------------------------------------------------------------- commands

    @Transactional
    public Notification markRead(Integer userId, Integer notificationId) {
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        if (notification.getReadAt() == null) {
            notification.setReadAt(LocalDateTime.now(ZoneOffset.UTC));
            notification = notificationRepository.save(notification);
        }
        return notification;
    }

    @Transactional
    public int markAllRead(Integer userId) {
        return notificationRepository.markAllReadByUserId(userId);
    }

    /**
     * Persists an in-app notification for a single recipient (HG-62 recipient targeting).
     */
    @Transactional
    public Notification createInAppNotification(Integer userId, String type, String title, String message, String payload) {
        Notification notification = new Notification();
        notification.setUserId(userId);
        notification.setNotificationType(normalizeType(type));
        notification.setTitle(trimTo(title, 120, "Notification"));
        notification.setMessage(trimTo(message, 255, "You have a new notification."));
        notification.setPayload(payload);
        notification.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        return notificationRepository.save(notification);
    }

    /**
     * Dispatches a notification to a recipient: persists in-app (if enabled) and sends
     * email/SMS (if enabled) using templates and bounded retries (HG-62/64/65).
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void dispatchToUser(Integer userId, String type, String title, String message, String payload) {
        if (userId == null) {
            return;
        }
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || user.getDeletedAt() != null) {
            return;
        }
        NotificationPreference pref = getOrCreatePreference(userId);
        String normalizedType = normalizeType(type);
        String safeTitle = trimTo(title, 120, "Notification");
        String safeMessage = trimTo(message, 255, "You have a new notification.");

        if (pref.isInAppEnabled() && isCategoryEnabled(pref, normalizedType)) {
            createInAppNotification(userId, normalizedType, safeTitle, safeMessage, payload);
        }

        NotificationTemplate template = buildTemplate(normalizedType, safeTitle, safeMessage, user);
        if (pref.isEmailEnabled() && isCategoryEnabled(pref, normalizedType) && StringUtils.hasText(user.getEmail())) {
            sendEmailWithRetry(user.getEmail(), template.subject(), template.emailBody());
        }
        if (pref.isSmsEnabled() && isCategoryEnabled(pref, normalizedType) && StringUtils.hasText(user.getPhoneNumber())) {
            sendSmsWithRetry(user.getPhoneNumber(), template.smsBody());
        }
    }

    /**
     * Dispatches the same event to multiple recipients (HG-62 recipient targeting).
     */
    @Transactional
    public void dispatchToUsers(List<Integer> userIds, String type, String title, String message, String payload) {
        if (userIds == null) {
            return;
        }
        for (Integer userId : userIds) {
            if (userId != null) {
                dispatchToUser(userId, type, title, message, payload);
            }
        }
    }

    // ------------------------------------------------------------- preferences

    @Transactional
    public NotificationPreference getOrCreatePreference(Integer userId) {
        return preferenceRepository.findById(userId)
                .orElseGet(() -> preferenceRepository.save(NotificationPreference.defaults(userId)));
    }

    @Transactional(readOnly = true)
    public Map<String, Boolean> getFrontendPreferences(Integer userId) {
        NotificationPreference pref = preferenceRepository.findById(userId)
                .orElseGet(() -> NotificationPreference.defaults(userId));
        return toFrontendPreferences(pref);
    }

    @Transactional
    public Map<String, Boolean> updateFrontendPreferences(Integer userId, Map<String, Object> body) {
        NotificationPreference pref = getOrCreatePreference(userId);
        boolean emailBooking = pref.isEmailEnabled() && pref.isBookingUpdates();
        boolean smsBooking = pref.isSmsEnabled() && pref.isBookingUpdates();
        boolean emailMarketing = pref.isEmailEnabled() && pref.isMarketingEnabled();
        boolean smsMarketing = pref.isSmsEnabled() && pref.isMarketingEnabled();

        if (body != null) {
            if (body.get("emailBookingUpdates") instanceof Boolean v) {
                emailBooking = v;
            }
            if (body.get("smsBookingUpdates") instanceof Boolean v) {
                smsBooking = v;
            }
            if (body.get("emailMarketing") instanceof Boolean v) {
                emailMarketing = v;
            }
            if (body.get("smsMarketing") instanceof Boolean v) {
                smsMarketing = v;
            }
        }

        pref.setEmailEnabled(emailBooking || emailMarketing);
        pref.setSmsEnabled(smsBooking || smsMarketing);
        pref.setBookingUpdates(emailBooking || smsBooking);
        pref.setMarketingEnabled(emailMarketing || smsMarketing);
        // In-app stays enabled unless explicitly managed elsewhere; keep existing value.
        if (!pref.isInAppEnabled() && (pref.isBookingUpdates() || pref.isMessagesEnabled())) {
            pref.setInAppEnabled(true);
        }
        preferenceRepository.save(pref);
        return toFrontendPreferences(pref);
    }

    private Map<String, Boolean> toFrontendPreferences(NotificationPreference pref) {
        Map<String, Boolean> out = new LinkedHashMap<>();
        out.put("emailBookingUpdates", pref.isEmailEnabled() && pref.isBookingUpdates());
        out.put("smsBookingUpdates", pref.isSmsEnabled() && pref.isBookingUpdates());
        out.put("emailMarketing", pref.isEmailEnabled() && pref.isMarketingEnabled());
        out.put("smsMarketing", pref.isSmsEnabled() && pref.isMarketingEnabled());
        return out;
    }

    // --------------------------------------------------------------- templates

    private record NotificationTemplate(String subject, String emailBody, String smsBody) {}

    private NotificationTemplate buildTemplate(String type, String title, String message, User user) {
        String name = user.getFirstName() != null && !user.getFirstName().isBlank() ? user.getFirstName().trim() : "there";
        String subject = "HandyGrid: " + title;
        String emailBody = "Hi " + name + ",\n\n" + message + "\n\n— HandyGrid";
        String smsBody = "HandyGrid: " + message;
        if (smsBody.length() > 160) {
            smsBody = smsBody.substring(0, 157) + "...";
        }
        // Type-specific templates (HG-65)
        return switch (type) {
            case "BOOKING_CREATED" -> new NotificationTemplate(
                    "HandyGrid: Booking request received",
                    "Hi " + name + ",\n\n" + message + "\n\nYou can view the booking details in HandyGrid.\n\n— HandyGrid",
                    smsBody);
            case "BOOKING_ACCEPTED" -> new NotificationTemplate(
                    "HandyGrid: Booking confirmed",
                    "Hi " + name + ",\n\nGood news — " + message + "\n\n— HandyGrid",
                    smsBody);
            case "BOOKING_REJECTED" -> new NotificationTemplate(
                    "HandyGrid: Booking update",
                    "Hi " + name + ",\n\n" + message + "\n\nYou can book another provider in HandyGrid.\n\n— HandyGrid",
                    smsBody);
            case "BOOKING_CANCELLED" -> new NotificationTemplate(
                    "HandyGrid: Booking cancelled",
                    "Hi " + name + ",\n\n" + message + "\n\n— HandyGrid",
                    smsBody);
            case "BOOKING_COMPLETED" -> new NotificationTemplate(
                    "HandyGrid: Booking completed",
                    "Hi " + name + ",\n\n" + message + "\n\nPlease confirm completion in HandyGrid.\n\n— HandyGrid",
                    smsBody);
            default -> new NotificationTemplate(subject, emailBody, smsBody);
        };
    }

    // --------------------------------------------------------- channel senders

    private void sendEmailWithRetry(String to, String subject, String body) {
        for (int attempt = 1; attempt <= MAX_EXTERNAL_ATTEMPTS; attempt++) {
            try {
                if (brevoEmailService.isConfigured()) {
                    boolean sent = brevoEmailService.send(to, subject, body);
                    if (sent) {
                        return;
                    }
                } else {
                    JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
                    if (mailSender != null && StringUtils.hasText(mailFrom)) {
                        SimpleMailMessage message = new SimpleMailMessage();
                        message.setFrom(mailFrom);
                        message.setTo(to);
                        message.setSubject(subject);
                        message.setText(body);
                        mailSender.send(message);
                        log.info("Notification email sent to {} via SMTP (attempt {})", to, attempt);
                        return;
                    }
                }
                if (logCodes) {
                    log.info("NOTIFICATION EMAIL (dev-only, not sent) to {} | subject: {} | body: {}", to, subject, body);
                    return;
                }
                log.warn("No email channel configured for notification to {} (attempt {}/{})", to, attempt, MAX_EXTERNAL_ATTEMPTS);
            } catch (RuntimeException ex) {
                log.warn("Notification email attempt {}/{} to {} failed: {}", attempt, MAX_EXTERNAL_ATTEMPTS, to, ex.getMessage());
            }
            backoff(attempt);
        }
        log.error("Notification email to {} failed after {} attempts", to, MAX_EXTERNAL_ATTEMPTS);
    }

    private void sendSmsWithRetry(String to, String body) {
        for (int attempt = 1; attempt <= MAX_EXTERNAL_ATTEMPTS; attempt++) {
            try {
                if (smsOtpSender.isConfigured()) {
                    boolean sent = smsOtpSender.send(to, body);
                    if (sent) {
                        return;
                    }
                } else if (logCodes) {
                    log.info("NOTIFICATION SMS (dev-only, not sent) to {} | body: {}", to, body);
                    return;
                } else {
                    log.warn("No SMS provider configured for notification to {} (attempt {}/{})", to, attempt, MAX_EXTERNAL_ATTEMPTS);
                }
            } catch (RuntimeException ex) {
                log.warn("Notification SMS attempt {}/{} to {} failed: {}", attempt, MAX_EXTERNAL_ATTEMPTS, to, ex.getMessage());
            }
            backoff(attempt);
        }
        log.error("Notification SMS to {} failed after {} attempts", to, MAX_EXTERNAL_ATTEMPTS);
    }

    private void backoff(int attempt) {
        if (attempt >= MAX_EXTERNAL_ATTEMPTS) {
            return;
        }
        try {
            Thread.sleep(RETRY_BACKOFF_MS * attempt);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }

    // ----------------------------------------------------------------- helpers

    private boolean isCategoryEnabled(NotificationPreference pref, String type) {
        if (type == null) {
            return true;
        }
        if (type.startsWith("BOOKING_")) {
            return pref.isBookingUpdates();
        }
        if (type.startsWith("MESSAGE_")) {
            return pref.isMessagesEnabled();
        }
        if (type.startsWith("MARKETING_")) {
            return pref.isMarketingEnabled();
        }
        return true;
    }

    private String normalizeType(String type) {
        if (!StringUtils.hasText(type)) {
            return "GENERAL";
        }
        return type.trim().toUpperCase();
    }

    private String trimTo(String value, int max, String fallback) {
        if (!StringUtils.hasText(value)) {
            return fallback;
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }
}
