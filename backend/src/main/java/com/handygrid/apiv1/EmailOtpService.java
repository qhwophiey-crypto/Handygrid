package com.handygrid.apiv1;

import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.JwtTokenProvider;
import com.handygrid.auth.entity.EmailVerificationCode;
import com.handygrid.user.entity.User;
import jakarta.annotation.PostConstruct;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Real 6-digit OTPs over email or SMS: generation, hashed storage,
 * expiry/attempt limits, and delivery via Brevo API (app.brevo.api-key)
 * or SMTP (spring.mail.* env config). At most one active code exists per
 * user + purpose, regardless of channel — sending a new code (by any
 * channel) invalidates the previous one. When app.otp.log-codes is on (the
 * local profile), codes are also written to the server log so the demo can
 * be completed without a mail/SMS provider. Never enable log-codes outside
 * local development.
 */
@Service
public class EmailOtpService {

    public static final String PURPOSE_EMAIL_VERIFICATION = "EMAIL_VERIFICATION";
    public static final String PURPOSE_EMAIL_CHANGE = "EMAIL_CHANGE";
    public static final String PURPOSE_PHONE_CHANGE = "PHONE_CHANGE";
    public static final String CHANNEL_EMAIL = "EMAIL";
    public static final String CHANNEL_SMS = "SMS";
    public static final String CHANNEL_VOICE = "VOICE";

    private static final Logger log = LoggerFactory.getLogger(EmailOtpService.class);
    private static final Duration CODE_TTL = Duration.ofMinutes(10);
    private static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final EmailVerificationCodeRepository codes;
    private final JwtTokenProvider jwtTokenProvider;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final BrevoEmailService brevoService;
    private final SmsOtpSender smsSender;
    private final String mailFrom;
    private final String frontendUrl;
    private final boolean logCodes;
    private final String mailHost;

    public EmailOtpService(
            EmailVerificationCodeRepository codes,
            JwtTokenProvider jwtTokenProvider,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            BrevoEmailService brevoService,
            SmsOtpSender smsSender,
            @Value("${app.mail-from:no-reply@handygrid.gh}") String mailFrom,
            @Value("${app.frontend.url:http://localhost:5173}") String frontendUrl,
            @Value("${app.otp.log-codes:false}") boolean logCodes,
            @Value("${spring.mail.host:}") String mailHost) {
        this.codes = codes;
        this.jwtTokenProvider = jwtTokenProvider;
        this.mailSenderProvider = mailSenderProvider;
        this.brevoService = brevoService;
        this.smsSender = smsSender;
        this.mailFrom = mailFrom;
        this.frontendUrl = frontendUrl;
        this.logCodes = logCodes;
        this.mailHost = mailHost;
    }

    @PostConstruct
    void logDeliveryStatus() {
        boolean mail = isMailConfigured();
        boolean brevo = brevoService.isConfigured();
        boolean sms = isSmsConfigured();
        if (!mail && !brevo && !sms && !logCodes) {
            log.warn("OTP DELIVERY NOT CONFIGURED: Brevo API key, SMTP (MAIL_HOST), "
                    + "or an SMS provider (SMS_PROVIDER) is set, and OTP_LOG_CODES is off — "
                    + "codes cannot be delivered. Set BREVTO_API_KEY and BREVTO_SENDER_EMAIL, "
                    + "or configure SMTP with MAIL_* env vars, or enable OTP_LOG_CODES for local demo.");
        } else {
            log.info("OTP delivery: brevoConfigured={} mailConfigured={} smsConfigured={} logCodes={}",
                    brevo, mail, sms, logCodes);
        }
    }

    public boolean isMailConfigured() {
        // Spring always creates a JavaMailSender bean, even with an empty
        // host, so bean presence does not mean delivery is configured.
        return StringUtils.hasText(mailHost);
    }

    public boolean isBrevoConfigured() {
        return brevoService.isConfigured();
    }

    public boolean isSmsConfigured() {
        return smsSender.isConfigured();
    }

    public boolean isLogCodes() {
        return logCodes;
    }

    /** Email can actually be delivered (Brevo, SMTP or local log-codes mode). */
    public boolean isEmailAvailable() {
        return brevoService.isConfigured() || StringUtils.hasText(mailHost) || logCodes;
    }

    /** SMS can actually be delivered (provider configured or local log-codes mode). */
    public boolean isSmsAvailable() {
        return smsSender.isConfigured() || logCodes;
    }

    /** Issues a fresh code (invalidating previous active ones for the purpose) and delivers it. */
    @Transactional
    public void sendCode(User user, String purpose, String target, String channel) {
        String destination = CHANNEL_EMAIL.equals(channel)
                ? target.trim().toLowerCase()
                : target.trim();
        // Fail closed before issuing a code nobody can deliver: saving a
        // code with no working channel would strand the user in PENDING.
        boolean smsChannel = CHANNEL_SMS.equals(channel) || CHANNEL_VOICE.equals(channel);
        boolean deliveryAvailable = logCodes || (smsChannel
                ? smsSender.isConfigured()
                : brevoService.isConfigured() || StringUtils.hasText(mailHost));
        if (!deliveryAvailable) {
            throw new ApiV1Exception(HttpStatus.SERVICE_UNAVAILABLE, "DELIVERY_UNAVAILABLE",
                    smsChannel
                            ? "Verification codes are temporarily unavailable. Please try again later."
                            : "Email verification is temporarily unavailable. Please try again later.");
        }
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        for (EmailVerificationCode previous : codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(
                user.getId(), purpose)) {
            previous.setConsumedAt(now);
            codes.save(previous);
        }
        String rawCode = generateCode();
        EmailVerificationCode code = new EmailVerificationCode();
        code.setUser(user);
        code.setTarget(destination);
        code.setPurpose(purpose);
        code.setChannel(channel);
        code.setCodeHash(jwtTokenProvider.sha256Hex(rawCode));
        code.setExpiresAt(now.plus(CODE_TTL));
        codes.save(code);

        if (logCodes) {
            log.info("OTP [{} via {}] for {}: {} (dev-only delivery, expires in 10 minutes)",
                    purpose, channel, destination, rawCode);
        }
        if (CHANNEL_SMS.equals(channel)) {
            // The trailing `@host #code` line is the WebOTP origin-bound
            // format Android uses to auto-fill the code on the verified site.
            String message = "Your HandyGrid code is " + rawCode + ". It expires in 10 minutes."
                    + "\n\n@" + frontendHost() + " #" + rawCode;
            boolean sent = smsSender.send(destination, message);
            failIfUndelivered(sent, code, smsChannelMessage(channel));
        } else if (CHANNEL_VOICE.equals(channel)) {
            boolean sent = smsSender.sendVoice(destination,
                    "Your HandyGrid verification code is " + rawCode + ". I repeat, " + rawCode + ".");
            failIfUndelivered(sent, code, smsChannelMessage(channel));
        } else {
            boolean sent = trySendMail(
                    destination,
                    "Your HandyGrid verification code",
                    "Your HandyGrid verification code is " + rawCode + ".\n\n"
                            + "It expires in 10 minutes. If you did not request it, ignore this email.\n");
            failIfUndelivered(sent, code, "Email verification is temporarily unavailable. Please try again later.");
        }
    }

    private static String smsChannelMessage(String channel) {
        return CHANNEL_VOICE.equals(channel)
                ? "Verification calls are temporarily unavailable. Please try again later."
                : "Verification codes are temporarily unavailable. Please try again later.";
    }

    /**
     * Fails closed when a configured channel did not deliver: the code is
     * consumed so nobody can verify against an undelivered code, and the
     * caller gets DELIVERY_UNAVAILABLE. With logCodes on (local profile)
     * the code was already logged for the developer, which counts as
     * delivered and the code stays usable.
     */
    private void failIfUndelivered(boolean sent, EmailVerificationCode code, String message) {
        if (sent || logCodes) {
            return;
        }
        code.setConsumedAt(LocalDateTime.now(ZoneOffset.UTC));
        codes.save(code);
        throw new ApiV1Exception(HttpStatus.SERVICE_UNAVAILABLE, "DELIVERY_UNAVAILABLE", message);
    }

    /** Verifies a submitted code against the latest active code for the purpose. */
    @Transactional
    public void verifyCode(User user, String purpose, String submittedCode) {
        verifyActiveCode(user, purpose, null, submittedCode);
    }

    /**
     * Verifies a code issued for a specific delivery channel (registration
     * verify by EMAIL or SMS). A code sent over the other channel is rejected
     * without consuming it so the user can still enter it on the right one.
     */
    @Transactional
    public void verifyCode(User user, String purpose, String channel, String submittedCode) {
        verifyActiveCode(user, purpose, channel, submittedCode);
    }

    private void verifyActiveCode(User user, String purpose, String channel, String submittedCode) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        EmailVerificationCode code = codes
                .findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(user.getId(), purpose)
                .filter(c -> c.isActive(now))
                .orElseThrow(() -> new ApiV1Exception(
                        HttpStatus.GONE, "VERIFICATION_EXPIRED", "That code has expired. Send a new one below."));
        if (channel != null && !channel.equalsIgnoreCase(code.getChannel())) {
            throw ApiV1Exception.validationField(
                    "code", "That code was sent by a different method. Check the code and channel.");
        }
        if (!jwtTokenProvider.sha256Hex(submittedCode.trim()).equals(code.getCodeHash())) {
            code.setAttempts(code.getAttempts() + 1);
            if (code.getAttempts() >= MAX_ATTEMPTS) {
                code.setConsumedAt(now);
                codes.save(code);
                throw ApiV1Exception.rateLimited("Too many attempts. Send a new code below.", 30);
            }
            codes.save(code);
            throw ApiV1Exception.validationField(
                    "code", "That code is not right. Check it and try again.");
        }
        code.setConsumedAt(now);
        codes.save(code);
    }

    /** True when an active code for the purpose was created within the window (resend cooldown). */
    @Transactional(readOnly = true)
    public boolean hasRecentCode(User user, String purpose, Duration within) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        return codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(user.getId(), purpose)
                .filter(c -> c.isActive(now)
                        && c.getCreatedAt() != null
                        && c.getCreatedAt().isAfter(now.minus(within)))
                .isPresent();
    }

    /** Emails a password-reset link; also logs the token in dev (log-codes local profile). */
    public void sendPasswordResetEmail(User user, String rawToken) {
        String link = frontendUrl + "/auth/reset-password?token=" + rawToken;
        if (logCodes) {
            log.info("Password reset link for {}: {} (dev-only delivery, expires in 30 minutes)", user.getEmail(), link);
        }
        trySendMail(
                user.getEmail(),
                "Reset your HandyGrid password",
                "We received a request to reset your HandyGrid password.\n\n"
                        + "Reset it here (link expires in 30 minutes):\n" + link + "\n\n"
                        + "If you did not request this, ignore this email. Your password stays the same.\n");
    }

    /**
     * Tries Brevo first, then SMTP. Returns false when nothing was delivered
     * (no channel configured, or every configured channel failed) so OTP
     * callers can fail closed; password-reset ignores the result to keep
     * its neutral response.
     */
    private boolean trySendMail(String to, String subject, String text) {
        if (brevoService.isConfigured()) {
            boolean sent = brevoService.send(to, subject, text);
            if (sent) {
                log.debug("Email sent via Brevo API to {}", to);
                return true;
            }
            log.warn("Brevo API send failed for {} to {}, trying SMTP fallback", subject, to);
        }

        if (!StringUtils.hasText(mailHost)) {
            log.warn("Mail is not configured (MAIL_HOST unset) and Brevo unavailable; email to {} was not sent.", to);
            return false;
        }
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            log.warn("Mail sender bean unavailable although MAIL_HOST is set; email to {} was not sent.", to);
            return false;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailFrom);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(text);
            sender.send(message);
            log.debug("Email sent via SMTP to {}", to);
            return true;
        } catch (MailException ex) {
            log.error("Failed to send email to {} (check MAIL_* SMTP settings or Brevo API key): {}", to, ex.getMessage());
            return false;
        }
    }

    private String generateCode() {
        // 100000-999999: always 6 digits, never the mock's reserved 000000.
        return String.valueOf(100_000 + RANDOM.nextInt(900_000));
    }

    /** Host of the configured frontend origin for the WebOTP `@host #code` suffix. */
    private String frontendHost() {
        try {
            String host = java.net.URI.create(frontendUrl).getHost();
            return StringUtils.hasText(host) ? host : "localhost";
        } catch (Exception ex) {
            return "localhost";
        }
    }
}