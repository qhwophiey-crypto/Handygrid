package com.handygrid.apiv1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.JwtTokenProvider;
import com.handygrid.auth.entity.EmailVerificationCode;
import com.handygrid.user.entity.User;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

@ExtendWith(MockitoExtension.class)
class EmailOtpServiceTest {

    private static final String EMAIL = "ama@test.gh";
    private static final String PHONE = "+233241112233";

    @Mock
    private EmailVerificationCodeRepository codes;

    @Mock
    private ObjectProvider<JavaMailSender> mailSenderProvider;

    @Mock
    private JavaMailSender mailSender;

    @Mock
    private BrevoEmailService brevoService;

    @Mock
    private SmsOtpSender smsSender;

    private JwtTokenProvider jwt;
    private EmailOtpService service;
    private User user;

    @BeforeEach
    void setUp() {
        jwt = new JwtTokenProvider("test-secret-for-otp-unit-tests", 60_000, 60_000);
        service = new EmailOtpService(
                codes, jwt, mailSenderProvider, brevoService, smsSender,
                "no-reply@handygrid.gh", "http://localhost:5173", false, "smtp.test");
        lenient().when(smsSender.isConfigured()).thenReturn(true);
        lenient().when(mailSenderProvider.getIfAvailable()).thenReturn(mailSender);
        user = new User();
        user.setId(7);
        user.setEmail(EMAIL);
    }

    @Test
    void sendCodeStoresHashAndEmailsSixDigitCode() {
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());

        service.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, EmailOtpService.CHANNEL_EMAIL);

        ArgumentCaptor<EmailVerificationCode> saved = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes).save(saved.capture());
        ArgumentCaptor<SimpleMailMessage> mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(mail.capture());

        String emailedCode = extractCode(mail.getValue().getText());
        assertThat(saved.getValue().getCodeHash()).isEqualTo(jwt.sha256Hex(emailedCode));
        assertThat(saved.getValue().getCodeHash()).isNotEqualTo(emailedCode);
        assertThat(saved.getValue().getChannel()).isEqualTo("EMAIL");
        assertThat(saved.getValue().getTarget()).isEqualTo(EMAIL);
        assertThat(saved.getValue().getExpiresAt()).isAfter(LocalDateTime.now(ZoneOffset.UTC));
        assertThat(mail.getValue().getTo()).containsExactly(EMAIL);
        assertThat(mail.getValue().getFrom()).isEqualTo("no-reply@handygrid.gh");
    }

    @Test
    void sendCodeSmsStoresChannelAndCallsSmsSender() {
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        when(smsSender.send(org.mockito.ArgumentMatchers.eq(PHONE), any())).thenReturn(true);

        service.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, PHONE, EmailOtpService.CHANNEL_SMS);

        ArgumentCaptor<EmailVerificationCode> saved = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes).save(saved.capture());
        ArgumentCaptor<String> message = ArgumentCaptor.forClass(String.class);
        verify(smsSender).send(org.mockito.ArgumentMatchers.eq(PHONE), message.capture());

        String textedCode = extractCode(message.getValue());
        assertThat(saved.getValue().getCodeHash()).isEqualTo(jwt.sha256Hex(textedCode));
        assertThat(saved.getValue().getChannel()).isEqualTo("SMS");
        assertThat(saved.getValue().getTarget()).isEqualTo(PHONE);
    }

    @Test
    void sendCodeSmsEndsWithOriginBoundWebOtpLine() {
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        when(smsSender.send(org.mockito.ArgumentMatchers.eq(PHONE), any())).thenReturn(true);

        service.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, PHONE, EmailOtpService.CHANNEL_SMS);

        ArgumentCaptor<String> message = ArgumentCaptor.forClass(String.class);
        verify(smsSender).send(org.mockito.ArgumentMatchers.eq(PHONE), message.capture());
        String textedCode = extractCode(message.getValue());
        assertThat(message.getValue()).endsWith("@" + "localhost #" + textedCode);
    }

    @Test
    void verifyCodeWithChannelRejectsMismatchedChannelWithoutConsuming() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        when(codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EmailOtpService.CHANNEL_SMS, "123456"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(ex.getFieldErrors()).extracting(ApiV1Exception.FieldError::field).containsExactly("code");
                });
        assertThat(code.getConsumedAt()).isNull();
        assertThat(code.getAttempts()).isZero();
    }

    @Test
    void sendCodeVoiceStoresChannelAndCallsVoiceSender() {
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        when(smsSender.sendVoice(org.mockito.ArgumentMatchers.eq(PHONE), any())).thenReturn(true);

        service.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, PHONE, EmailOtpService.CHANNEL_VOICE);

        ArgumentCaptor<EmailVerificationCode> saved = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes).save(saved.capture());
        ArgumentCaptor<String> spoken = ArgumentCaptor.forClass(String.class);
        verify(smsSender).sendVoice(org.mockito.ArgumentMatchers.eq(PHONE), spoken.capture());

        String voicedCode = extractCode(spoken.getValue());
        assertThat(saved.getValue().getCodeHash()).isEqualTo(jwt.sha256Hex(voicedCode));
        assertThat(saved.getValue().getChannel()).isEqualTo("VOICE");
        assertThat(saved.getValue().getTarget()).isEqualTo(PHONE);
        assertThat(spoken.getValue()).contains("I repeat, " + voicedCode);
    }

    @Test
    void verifyCodeAcceptsCorrectCodeAndConsumesIt() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        when(codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(Optional.of(code));

        service.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, "123456");

        assertThat(code.getConsumedAt()).isNotNull();
        verify(codes).save(code);
    }

    @Test
    void verifyCodeWrongCodeIs422AndIncrementsAttempts() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        when(codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, "654321"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(ex.getCode()).isEqualTo("VALIDATION_ERROR");
                });
        assertThat(code.getAttempts()).isEqualTo(1);
        assertThat(code.getConsumedAt()).isNull();
    }

    @Test
    void verifyCodeFifthWrongAttemptIs429AndConsumesCode() {
        EmailVerificationCode code = activeCode("123456", 4, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        when(codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, "654321"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
                    assertThat(ex.getCode()).isEqualTo("RATE_LIMITED");
                    assertThat(ex.getRetryAfterSeconds()).isEqualTo(30);
                });
        assertThat(code.getConsumedAt()).isNotNull();
    }

    @Test
    void verifyCodeExpiredIs410() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).minusMinutes(1));
        when(codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, "123456"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.GONE);
                    assertThat(ex.getCode()).isEqualTo("VERIFICATION_EXPIRED");
                });
    }

    @Test
    void hasRecentCodeDetectsFreshCodeWithinWindow() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        code.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        when(codes.findTopByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(Optional.of(code));

        assertThat(service.hasRecentCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, Duration.ofSeconds(30)))
                .isTrue();
    }

    @Test
    void sendCodeFailsClosedWhenNoEmailDeliveryConfigured() {
        EmailOtpService strict = new EmailOtpService(
                codes, jwt, mailSenderProvider, brevoService, smsSender,
                "no-reply@handygrid.gh", "http://localhost:5173", false, "");

        assertThatThrownBy(() -> strict.sendCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, EmailOtpService.CHANNEL_EMAIL))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(ex.getCode()).isEqualTo("DELIVERY_UNAVAILABLE");
                });
        verify(codes, never()).save(any());
    }

    @Test
    void sendCodeWithLogCodesSucceedsWithoutMailDelivery() {
        // Local profile: logCodes on, no Brevo key, no MAIL_HOST. The code
        // is delivered via the log line, so sendCode must not fail closed
        // or consume the code (registration would roll back otherwise).
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        EmailOtpService local = new EmailOtpService(
                codes, jwt, mailSenderProvider, brevoService, smsSender,
                "no-reply@handygrid.gh", "http://localhost:5173", true, "");

        local.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, EmailOtpService.CHANNEL_EMAIL);

        ArgumentCaptor<EmailVerificationCode> saved = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes).save(saved.capture());
        assertThat(saved.getValue().getConsumedAt()).isNull();
        assertThat(saved.getValue().getCodeHash()).isNotBlank();
    }

    @Test
    void sendCodeSmsFailsClosedWhenSmsSendReturnsFalse() {
        // Provider configured but the send itself failed (e.g. Hubtel 401 or
        // insufficient balance): the code must be consumed and the caller
        // gets DELIVERY_UNAVAILABLE, never a silent success.
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        when(smsSender.send(org.mockito.ArgumentMatchers.eq(PHONE), any())).thenReturn(false);

        assertThatThrownBy(() -> service.sendCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, PHONE, EmailOtpService.CHANNEL_SMS))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(ex.getCode()).isEqualTo("DELIVERY_UNAVAILABLE");
                });
        ArgumentCaptor<EmailVerificationCode> consumed = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes, org.mockito.Mockito.atLeast(2)).save(consumed.capture());
        assertThat(consumed.getValue().getConsumedAt()).isNotNull();
    }

    @Test
    void sendCodeVoiceFailsClosedWhenVoiceSendReturnsFalse() {
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        when(smsSender.sendVoice(org.mockito.ArgumentMatchers.eq(PHONE), any())).thenReturn(false);

        assertThatThrownBy(() -> service.sendCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, PHONE, EmailOtpService.CHANNEL_VOICE))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(ex.getCode()).isEqualTo("DELIVERY_UNAVAILABLE");
                });
    }

    @Test
    void sendCodeSmsWithLogCodesSucceedsWhenSmsSendReturnsFalse() {
        // Local dev mirror of the email log-codes rule: the logged code is
        // the delivery, so a failed provider send must not strand the user.
        when(codes.findAllByUserIdAndPurposeAndConsumedAtIsNull(7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION))
                .thenReturn(List.of());
        when(smsSender.send(org.mockito.ArgumentMatchers.eq(PHONE), any())).thenReturn(false);
        EmailOtpService local = new EmailOtpService(
                codes, jwt, mailSenderProvider, brevoService, smsSender,
                "no-reply@handygrid.gh", "http://localhost:5173", true, "smtp.test");

        local.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, PHONE, EmailOtpService.CHANNEL_SMS);

        ArgumentCaptor<EmailVerificationCode> saved = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes, org.mockito.Mockito.atLeastOnce()).save(saved.capture());
        assertThat(saved.getValue().getConsumedAt()).isNull();
    }

    @Test
    void sendCodeSmsFailsClosedWhenSmsNotConfigured() {
        SmsOtpSender smsOff = mock(SmsOtpSender.class);
        EmailOtpService strict = new EmailOtpService(
                codes, jwt, mailSenderProvider, brevoService, smsOff,
                "no-reply@handygrid.gh", "http://localhost:5173", false, "smtp.test");

        assertThatThrownBy(() -> strict.sendCode(
                        user, EmailOtpService.PURPOSE_PHONE_CHANGE, PHONE, EmailOtpService.CHANNEL_SMS))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(ex.getCode()).isEqualTo("DELIVERY_UNAVAILABLE");
                });
        verify(codes, never()).save(any());
    }

    @Test
    void mailNotConfiguredWhenHostBlankEvenThoughSenderBeanExists() {
        EmailOtpService strict = new EmailOtpService(
                codes, jwt, mailSenderProvider, brevoService, smsSender,
                "no-reply@handygrid.gh", "http://localhost:5173", false, "");

        assertThat(strict.isMailConfigured()).isFalse();
        assertThat(service.isMailConfigured()).isTrue();
    }

    private EmailVerificationCode activeCode(String rawCode, int attempts, LocalDateTime expiresAt) {
        EmailVerificationCode code = new EmailVerificationCode();
        code.setUser(user);
        code.setTarget(EMAIL);
        code.setPurpose(EmailOtpService.PURPOSE_EMAIL_VERIFICATION);
        code.setChannel("EMAIL");
        code.setCodeHash(jwt.sha256Hex(rawCode));
        code.setExpiresAt(expiresAt);
        code.setAttempts(attempts);
        return code;
    }

    private String extractCode(String text) {
        Matcher matcher = Pattern.compile("\\b(\\d{6})\\b").matcher(text);
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }
}
