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

/**
 * Real 6-digit OTPs over email or SMS: generation, hashed storage,
 * expiry/attempt limits, and delivery via SMTP (spring.mail.* env config)
 * or an SMS provider (app.sms.provider). At most one active code exists per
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
    private final SmsOtpSender smsSender;
    private final String mailFrom;
    private final String frontendUrl;
    private final boolean logCodes;

    public EmailOtpService(
            EmailVerificationCodeRepository codes,
            JwtTokenProvider jwtTokenProvider,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            SmsOtpSender smsSender,
            @Value("${app.mail-from:no-reply@handygrid.gh}") String mailFrom,
            @Value("${app.frontend.url:http://localhost:5173}") String frontendUrl,
            @Value("${app.otp.log-codes:false}") boolean logCodes) {
        this.codes = codes;
        this.jwtTokenProvider = jwtTokenProvider;
        this.mailSenderProvider = mailSenderProvider;
        this.smsSender = smsSender;
        this.mailFrom = mailFrom;
        this.frontendUrl = frontendUrl;
        this.logCodes = logCodes;
    }

    @PostConstruct
    void logDeliveryStatus() {
        boolean mail = isMailConfigured();
        boolean sms = isSmsConfigured();
        if (!mail && !sms && !logCodes) {
            log.warn("OTP DELIVERY NOT CONFIGURED: neither SMTP (MAIL_HOST) nor an SMS provider "
                    + "(SMS_PROVIDER) is set, and OTP_LOG_CODES is off — codes cannot be delivered. "
                    + "Set MAIL_* env vars (see backend/.env.example) or enable OTP_LOG_CODES for local demo.");
        } else {
            log.info("OTP delivery: mailConfigured={} smsConfigured={} logCodes={}", mail, sms, logCodes);
        }
    }

    public boolean isMailConfigured() {
        return mailSenderProvider.getIfAvailable() != null;
    }

    public boolean isSmsConfigured() {
        return smsSender.isConfigured();
    }

    public boolean isLogCodes() {
        return logCodes;
    }

    /** Issues a fresh code (invalidating previous active ones for the purpose) and delivers it. */
    @Transactional
    public void sendCode(User user, String purpose, String target, String channel) {
        String destination = CHANNEL_EMAIL.equals(channel)
                ? target.trim().toLowerCase()
                : target.trim();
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
            smsSender.send(destination, "Your HandyGrid code is " + rawCode + ". It expires in 10 minutes.");
        } else if (CHANNEL_VOICE.equals(channel)) {
            smsSender.sendVoice(destination,
                    "Your HandyGrid verification code is " + rawCode + ". I repeat, " + rawCode + ".");
        } else {
            sendMail(
                    destination,
                    "Your HandyGrid verification code",
                    "Your HandyGrid verification code is " + rawCode + ".\n\n"
                            + "It expires in 10 minutes. If you did not request it, ignore this email.\n");
        }
    }

    /** Verifies a submitted code against the latest active code for the purpose. */
    @Transactional
    public void verifyCode(User user, String purpose, String submittedCode) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        EmailVerificationCode code = codes
                .findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(user.getId(), purpose)
                .filter(c -> c.isActive(now))
                .orElseThrow(() -> new ApiV1Exception(
                        HttpStatus.GONE, "VERIFICATION_EXPIRED", "That code has expired. Send a new one below."));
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
        sendMail(
                user.getEmail(),
                "Reset your HandyGrid password",
                "We received a request to reset your HandyGrid password.\n\n"
                        + "Reset it here (link expires in 30 minutes):\n" + link + "\n\n"
                        + "If you did not request this, ignore this email — your password stays the same.\n");
    }

    private void sendMail(String to, String subject, String text) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            log.warn("Mail is not configured (MAIL_HOST unset); email to {} was not sent. "
                    + "In the local profile the code is in the log line above.", to);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailFrom);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(text);
            sender.send(message);
        } catch (MailException ex) {
            // Never fail the auth request because delivery hiccuped: the code
            // remains valid and can be re-sent. The failure is loud in logs.
            log.error("Failed to send email to {} (check MAIL_* SMTP settings): {}", to, ex.getMessage());
        }
    }

    private String generateCode() {
        // 100000-999999: always 6 digits, never the mock's reserved 000000.
        return String.valueOf(100_000 + RANDOM.nextInt(900_000));
    }
}
