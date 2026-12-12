package com.handygrid.apiv1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.handygrid.auth.EmailVerificationCodeRepository;
import com.handygrid.auth.JwtTokenProvider;
import com.handygrid.auth.entity.EmailVerificationCode;
import com.handygrid.user.entity.User;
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

    @Mock
    private EmailVerificationCodeRepository codes;

    @Mock
    private ObjectProvider<JavaMailSender> mailSenderProvider;

    @Mock
    private JavaMailSender mailSender;

    private JwtTokenProvider jwt;
    private EmailOtpService service;
    private User user;

    @BeforeEach
    void setUp() {
        jwt = new JwtTokenProvider("test-secret-for-otp-unit-tests", 60_000, 60_000);
        service = new EmailOtpService(
                codes, jwt, mailSenderProvider, "no-reply@handygrid.gh", "http://localhost:5173", false);
        lenient().when(mailSenderProvider.getIfAvailable()).thenReturn(mailSender);
        user = new User();
        user.setId(7);
        user.setEmail(EMAIL);
    }

    @Test
    void sendCodeStoresHashAndEmailsSixDigitCode() {
        when(codes.findAllByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNull(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL))
                .thenReturn(List.of());

        service.sendCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL);

        ArgumentCaptor<EmailVerificationCode> saved = ArgumentCaptor.forClass(EmailVerificationCode.class);
        verify(codes).save(saved.capture());
        ArgumentCaptor<SimpleMailMessage> mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(mail.capture());

        Matcher matcher = Pattern.compile("\\b(\\d{6})\\b").matcher(mail.getValue().getText());
        assertThat(matcher.find()).isTrue();
        String emailedCode = matcher.group(1);
        assertThat(saved.getValue().getCodeHash()).isEqualTo(jwt.sha256Hex(emailedCode));
        assertThat(saved.getValue().getCodeHash()).isNotEqualTo(emailedCode);
        assertThat(saved.getValue().getExpiresAt()).isAfter(LocalDateTime.now(ZoneOffset.UTC));
        assertThat(mail.getValue().getTo()).containsExactly(EMAIL);
        assertThat(mail.getValue().getFrom()).isEqualTo("no-reply@handygrid.gh");
    }

    @Test
    void verifyCodeAcceptsCorrectCodeAndConsumesIt() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        when(codes.findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL))
                .thenReturn(Optional.of(code));

        service.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, "123456");

        assertThat(code.getConsumedAt()).isNotNull();
        verify(codes).save(code);
    }

    @Test
    void verifyCodeWrongCodeIs422AndIncrementsAttempts() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        when(codes.findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, "654321"))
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
        when(codes.findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, "654321"))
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
        when(codes.findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL))
                .thenReturn(Optional.of(code));

        assertThatThrownBy(() -> service.verifyCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, "123456"))
                .isInstanceOfSatisfying(ApiV1Exception.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.GONE);
                    assertThat(ex.getCode()).isEqualTo("VERIFICATION_EXPIRED");
                });
    }

    @Test
    void hasRecentCodeDetectsFreshCodeWithinWindow() {
        EmailVerificationCode code = activeCode("123456", 0, LocalDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        code.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        when(codes.findTopByUserIdAndPurposeAndTargetEmailAndConsumedAtIsNullOrderByCreatedAtDesc(
                        7, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL))
                .thenReturn(Optional.of(code));

        assertThat(service.hasRecentCode(
                        user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, EMAIL, java.time.Duration.ofSeconds(30)))
                .isTrue();
    }

    private EmailVerificationCode activeCode(String rawCode, int attempts, LocalDateTime expiresAt) {
        EmailVerificationCode code = new EmailVerificationCode();
        code.setUser(user);
        code.setTargetEmail(EMAIL);
        code.setPurpose(EmailOtpService.PURPOSE_EMAIL_VERIFICATION);
        code.setCodeHash(jwt.sha256Hex(rawCode));
        code.setExpiresAt(expiresAt);
        code.setAttempts(attempts);
        return code;
    }
}
