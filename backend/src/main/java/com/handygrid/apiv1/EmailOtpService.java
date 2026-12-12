package com.handygrid.apiv1;

import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.JwtTokenProvider;
import com.handygrid.auth.entity.EmailVerificationCode;
import com.handygrid.user.entity.User;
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
 * Real 6-digit email OTPs: generation, hashed storage, expiry/attempt limits,
 * and delivery via SMTP (spring.mail.* env config). When no SMTP host is
 * configured — or when app.otp.log-codes is on (local profile) — the code is
 * also written to the server log so the local demo can be completed without
 * a mail server. Never enable log-codes outside local development.
 */
@Service
public class EmailOtpService {

    public static final String PURPOSE_EMAIL_VERIFICATION = "EMAIL_VERIFICATION";
    public static final String PURPOSE_EMAIL_CHANGE = "EMAIL_CHANGE";

    private static final Logger log = LoggerFactory.getLogger(EmailOtpService.class);
    private static final Duration CODE_TTL = Duration.ofMinutes(10);
    private static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final EmailVerificationCodeRepository codes;
    private final JwtTokenProvider jwtTokenProvider;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String mailFrom;
    private final String frontendUrl;
    private final boolean logCodes;

    public EmailOtpService(
            EmailVerificationCodeRepository codes,
            JwtTokenProvider jwtTokenProvider,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail-from:no-reply@handygrid.gh}") String mailFrom,
            @Value("${app.frontend.url:http://localhost:5173}") String frontendUrl,
            @Value("${app.otp.log-codes:false}") boolean logCodes) {
        this.codes = codes;
        this.jwtTokenProvider = jwtTokenProvider;
        this.mailSenderProvider = mailSenderProvider;
        this.mailFrom = mailFrom;
        this.frontendUrl = frontendUrl;
        this.logCodes = logCodes;
    }

    /** Issues a fresh code (invalidating previous active ones) and emails it. */
    @Transactional
    public void sendCode(User user, String purpose, String targetEmail) {
        String target = targetEmail.trim().toLowerCase();
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        for (EmailVerificationCode previous : codes.findAllByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNull(
                user.getId(), purpose, target)) {
            previous.setConsumedAt(now);
            codes.save(previous);
        }
        String rawCode = generateCode();
        EmailVerificationCode code = new EmailVerificationCode();
        code.setUser(user);
        code.setTargetEmail(target);
        code.setPurpose(purpose);
        code.setCodeHash(jwtTokenProvider.sha256Hex(rawCode));
        code.setExpiresAt(now.plus(CODE_TTL));
        codes.save(code);

        if (logCodes) {
            log.info("OTP [{}] for {}: {} (dev-only delivery, expires in 10 minutes)", purpose, target, rawCode);
        }
        sendMail(
                target,
                "Your HandyGrid verification code",
                "Your HandyGrid verification code is " + rawCode + ".\n\n"
                        + "It expires in 10 minutes. If you did not request it, ignore this email.\n");
    }

    /** Verifies a submitted code; throws ApiV1Exception (422/410/429) on failure. */
    @Transactional
    public void verifyCode(User user, String purpose, String targetEmail, String submittedCode) {
        String target = targetEmail.trim().toLowerCase();
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        EmailVerificationCode code = codes
                .findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        user.getId(), purpose, target)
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

    /** Latest active code created in the last 30s, if any (resend cooldown). */
    @Transactional(readOnly = true)
    public boolean hasRecentCode(User user, String purpose, String targetEmail, Duration within) {
        String target = targetEmail.trim().toLowerCase();
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        return codes.findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        user.getId(), purpose, target)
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
            log.warn("Mail is not configured (MAIL_HOST unset); email to {} was not sent", to);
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
            log.error("Failed to send email to {}: {}", to, ex.getMessage());
        }
    }

    private String generateCode() {
        // 100000-999999: always 6 digits, never the mock's reserved 000000.
        return String.valueOf(100_000 + RANDOM.nextInt(900_000));
    }
}
