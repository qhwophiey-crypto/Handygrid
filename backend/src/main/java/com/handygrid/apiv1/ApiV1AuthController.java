package com.handygrid.apiv1;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.handygrid.auth.AuthService;
import com.handygrid.auth.JwtTokenProvider;
import com.handygrid.auth.PasswordPolicy;
import com.handygrid.auth.PasswordResetTokenRepository;
import com.handygrid.auth.dto.AuthResponse;
import com.handygrid.auth.dto.LoginRequest;
import com.handygrid.auth.dto.LogoutRequest;
import com.handygrid.auth.dto.RefreshTokenRequest;
import com.handygrid.auth.dto.RegisterRequest;
import com.handygrid.auth.entity.PasswordResetToken;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.user.UserRepository;
import com.handygrid.user.UserSessionRepository;
import com.handygrid.user.entity.User;
import com.handygrid.user.entity.UserSession;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Frontend-facing auth API under /api/v1/auth, shaped to the contracts in
 * frontend/src/services/authService.js + accountService.js:
 * login takes {identifier,password} and returns a raw {accessToken,user};
 * refresh is cookie-based (httpOnly HG_REFRESH_TOKEN, Path=/api/v1/auth) and
 * also accepts a {refreshToken} body for non-browser clients. All business
 * logic is delegated to the existing {@link AuthService}.
 *
 * Email OTPs are real: issued, hashed and delivered by EmailOtpService over
 * SMTP when MAIL_* is configured, and logged to the console in the local
 * profile (app.otp.log-codes) so the demo works without a mail server.
 * Phone-change codes are real SMS OTPs when an SMS provider is configured
 * (app.sms.provider), otherwise logged in local dev like email codes.
 */
@RestController
@RequestMapping("/api/v1/auth")
@Transactional
public class ApiV1AuthController {

    private static final Logger log = LoggerFactory.getLogger(ApiV1AuthController.class);
    private static final String REFRESH_COOKIE = "HG_REFRESH_TOKEN";
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final AuthService authService;
    private final UserRepository userRepository;
    private final UserSessionRepository userSessionRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final ObjectMapper objectMapper;
    private final EmailOtpService emailOtpService;
    private final ProviderRepository providerRepository;

    public ApiV1AuthController(
            AuthService authService,
            UserRepository userRepository,
            UserSessionRepository userSessionRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            ObjectMapper objectMapper,
            EmailOtpService emailOtpService,
            ProviderRepository providerRepository) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.userSessionRepository = userSessionRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.objectMapper = objectMapper;
        this.emailOtpService = emailOtpService;
        this.providerRepository = providerRepository;
    }

    public record ProviderBody(
            String providerType, String displayName, String businessName, String headline, Integer yearsOfExperience) {
    }

    public record RegisterBody(
            String firstName,
            String lastName,
            String email,
            String phone,
            String password,
            String consentAcceptedAt,
            ProviderBody provider) {
    }

    public record LoginBody(String identifier, String password) {
    }

    public record VerifyEmailBody(String email, String code, String purpose) {
    }

    public record VerifyPhoneBody(String phone, String code, String purpose) {
    }

    public record VerifyRegistrationBody(String email, String code, String channel) {
    }

    public record ResendBody(String channel, String purpose, String target) {
    }

    public record ForgotBody(String email) {
    }

    public record ResetBody(String token, String newPassword) {
    }

    public record ChangePasswordBody(String currentPassword, String newPassword) {
    }

    public record EmailChangeBody(String newEmail) {
    }

    public record PhoneChangeBody(String newPhone) {
    }

    // ---------------------------------------------------------------- register

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(
            @RequestBody RegisterBody body, HttpServletRequest httpRequest) {
        List<ApiV1Exception.FieldError> errors = new ArrayList<>();
        if (body == null || blankOrTooLong(body.firstName(), 60)) {
            errors.add(new ApiV1Exception.FieldError("firstName", "Enter your first name (up to 60 characters)."));
        }
        if (body == null || blankOrTooLong(body.lastName(), 60)) {
            errors.add(new ApiV1Exception.FieldError("lastName", "Enter your last name (up to 60 characters)."));
        }
        String email = body == null || body.email() == null ? "" : body.email().trim().toLowerCase();
        if (!EMAIL_PATTERN.matcher(email).matches() || email.length() > 190) {
            errors.add(new ApiV1Exception.FieldError("email", "Enter a valid email address."));
        }
        String phone = body == null ? null : normalizeGhPhone(body.phone());
        if (phone == null) {
            errors.add(new ApiV1Exception.FieldError("phone", "Enter a valid Ghana phone number."));
        }
        String passwordError = PasswordPolicy.errorFor(body == null ? null : body.password());
        if (passwordError != null) {
            errors.add(new ApiV1Exception.FieldError("password", passwordError));
        }
        if (body == null || !StringUtils.hasText(body.consentAcceptedAt())) {
            errors.add(new ApiV1Exception.FieldError("consent", "Accept the terms to continue."));
        }
        if (body != null && body.provider() != null) {
            ProviderBody p = body.provider();
            if (!"INDIVIDUAL".equals(p.providerType()) && !"BUSINESS".equals(p.providerType())) {
                errors.add(new ApiV1Exception.FieldError("providerType", "Choose your provider type."));
            }
            if (blankOrTooLong(p.displayName(), 60)) {
                errors.add(new ApiV1Exception.FieldError("displayName", "Enter a display name (up to 60 characters)."));
            }
            if (StringUtils.hasText(p.businessName()) && p.businessName().trim().length() > 160) {
                errors.add(new ApiV1Exception.FieldError("businessName", "Business name is up to 160 characters."));
            } else if ("BUSINESS".equals(p.providerType()) && !StringUtils.hasText(p.businessName())) {
                errors.add(new ApiV1Exception.FieldError("businessName", "Enter your business name."));
            }
            if (StringUtils.hasText(p.headline()) && p.headline().trim().length() > 120) {
                errors.add(new ApiV1Exception.FieldError("headline", "Headline is up to 120 characters."));
            }
            if (p.yearsOfExperience() == null || p.yearsOfExperience() < 0 || p.yearsOfExperience() > 60) {
                errors.add(new ApiV1Exception.FieldError("yearsOfExperience", "Enter your years of experience (0 to 60)."));
            }
        }
        if (!errors.isEmpty()) {
            throw ApiV1Exception.validation(errors);
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiV1Exception(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email address already exists.");
        }

        RegisterRequest request = new RegisterRequest();
        request.setFirstName(body.firstName().trim());
        request.setLastName(body.lastName().trim());
        request.setEmail(email);
        request.setPhone(phone);
        request.setPassword(body.password());
        request.setRole(body.provider() != null ? "PROVIDER" : "CUSTOMER");

        // Register never logs the frontend in (it routes to verification);
        // the tokens AuthService mints here are discarded by this adapter.
        authService.register(request, clientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        User savedUser = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiV1Exception(
                        HttpStatus.INTERNAL_SERVER_ERROR, "REGISTRATION_FAILED", "We could not create the account."));
        if (body.provider() != null) {
            ProviderBody p = body.provider();
            ProviderProfile profile = new ProviderProfile();
            profile.setUserId(savedUser.getId());
            profile.setDisplayName(p.displayName().trim());
            profile.setProviderType(p.providerType());
            profile.setBusinessName(StringUtils.hasText(p.businessName()) ? p.businessName().trim() : null);
            profile.setHeadline(StringUtils.hasText(p.headline()) ? p.headline().trim() : null);
            profile.setYearsExperience(p.yearsOfExperience());
            providerRepository.save(profile);
        }
        emailOtpService.sendCode(
                savedUser, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, email, EmailOtpService.CHANNEL_EMAIL);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("status", "PENDING");
        out.put("nextStep", "EMAIL_VERIFICATION");
        return ResponseEntity.status(HttpStatus.CREATED).body(out);
    }

    // ------------------------------------------------------------------- login

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody LoginBody body, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        if (body == null || !StringUtils.hasText(body.identifier()) || !StringUtils.hasText(body.password())) {
            throw new ApiV1Exception(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
        }
        String identifier = body.identifier().trim();
        String email;
        if (identifier.contains("@")) {
            email = identifier.toLowerCase();
        } else {
            String phone = normalizeGhPhone(identifier);
            Optional<User> byPhone = phone == null
                    ? Optional.empty()
                    : userRepository.findByPhoneNumber(phone);
            email = byPhone.map(User::getEmail).orElse(null);
            if (email == null) {
                throw new ApiV1Exception(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
            }
        }
        AuthResponse auth = authService.login(new LoginRequest(email, body.password()), clientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiV1Exception(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password."));
        setRefreshCookie(httpResponse, auth.getRefreshToken());
        return authBody(auth, user);
    }

    @PostMapping("/refresh")
    public Map<String, Object> refresh(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String token = readCookie(httpRequest);
        if (!StringUtils.hasText(token)) {
            token = readBodyRefreshToken(httpRequest);
        }
        if (!StringUtils.hasText(token)) {
            throw new ApiV1Exception(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
        }
        AuthResponse auth;
        try {
            auth = authService.refreshToken(new RefreshTokenRequest(token.trim()), clientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        } catch (ResponseStatusException ex) {
            throw new ApiV1Exception(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
        }
        setRefreshCookie(httpResponse, auth.getRefreshToken());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("accessToken", auth.getAccessToken());
        out.put("expiresIn", auth.getExpiresIn());
        return out;
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse, Authentication authentication) {
        String token = readCookie(httpRequest);
        if (!StringUtils.hasText(token)) {
            token = readBodyRefreshToken(httpRequest);
        }
        String bearer = extractBearer(httpRequest);
        authService.logout(bearer, StringUtils.hasText(token) ? new LogoutRequest(token) : null,
                authentication != null ? authentication.getName() : null);
        clearRefreshCookie(httpResponse);
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------------ verification

    /** Public delivery capabilities so the verify screen only offers usable channels. */
    @GetMapping("/capabilities")
    public Map<String, Object> capabilities() {
        boolean emailConfigured = emailOtpService.isMailConfigured() || emailOtpService.isBrevoConfigured();
        boolean smsConfigured = emailOtpService.isSmsConfigured();
        boolean emailAvailable = emailOtpService.isEmailAvailable();
        boolean smsAvailable = emailOtpService.isSmsAvailable();
        List<String> channels = new ArrayList<>();
        if (emailAvailable) {
            channels.add(EmailOtpService.CHANNEL_EMAIL);
        }
        if (smsAvailable) {
            channels.add(EmailOtpService.CHANNEL_SMS);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("emailConfigured", emailConfigured);
        out.put("smsConfigured", smsConfigured);
        out.put("emailAvailable", emailAvailable);
        out.put("smsAvailable", smsAvailable);
        out.put("otpLogCodes", emailOtpService.isLogCodes());
        out.put("channels", channels);
        return out;
    }

    /**
     * Completes registration verification over the chosen channel and opens a
     * real session immediately (auto sign in): EMAIL marks the email verified,
     * SMS marks the phone verified. Either one clears the login gate.
     */
    @PostMapping("/verify-registration")
    public Map<String, Object> verifyRegistration(
            @RequestBody VerifyRegistrationBody body, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String email = body == null || body.email() == null ? "" : body.email().trim().toLowerCase();
        if (!EMAIL_PATTERN.matcher(email).matches() || email.length() > 190) {
            throw ApiV1Exception.validationField("email", "Enter a valid email address.");
        }
        String channel = body.channel() == null ? EmailOtpService.CHANNEL_EMAIL : body.channel().trim().toUpperCase();
        if (!EmailOtpService.CHANNEL_EMAIL.equals(channel) && !EmailOtpService.CHANNEL_SMS.equals(channel)) {
            throw ApiV1Exception.validationField("channel", "Choose how you want to get your code.");
        }
        checkCode(body.code());
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> ApiV1Exception.notFound("We could not find that account."));
        if (EmailOtpService.CHANNEL_EMAIL.equals(channel) && user.getEmailVerifiedAt() != null) {
            throw new ApiV1Exception(HttpStatus.CONFLICT, "VERIFICATION_ALREADY_USED", "That email is already verified.");
        }
        if (EmailOtpService.CHANNEL_SMS.equals(channel) && user.getPhoneVerifiedAt() != null) {
            throw new ApiV1Exception(
                    HttpStatus.CONFLICT, "VERIFICATION_ALREADY_USED", "That phone number is already verified.");
        }
        emailOtpService.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, channel, body.code());
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (EmailOtpService.CHANNEL_EMAIL.equals(channel)) {
            user.setEmailVerifiedAt(now);
        } else {
            user.setPhoneVerifiedAt(now);
        }
        userRepository.save(user);
        AuthResponse auth = authService.issueVerifiedSession(
                user, clientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        setRefreshCookie(httpResponse, auth.getRefreshToken());
        return authBody(auth, user);
    }

    @PostMapping("/verify-email")
    public ResponseEntity<Void> verifyEmail(@RequestBody VerifyEmailBody body, Authentication authentication) {
        checkCode(body == null ? null : body.code());
        String email = body == null || body.email() == null ? "" : body.email().trim().toLowerCase();
        if (body != null && "EMAIL_CHANGE".equals(body.purpose())) {
            User user = ApiV1UserMapper.requireUser(userRepository, authentication);
            emailOtpService.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_CHANGE, body.code());
            if (!email.equalsIgnoreCase(user.getEmail()) && userRepository.existsByEmailIgnoreCase(email)) {
                throw new ApiV1Exception(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email address already exists.");
            }
            // The access token's subject is the old email; the frontend's
            // refresh interceptor recovers by minting a fresh token (new
            // subject) from the refresh cookie on the next 401.
            user.setEmail(email);
            user.setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
            userRepository.save(user);
            return ResponseEntity.noContent().build();
        }
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> ApiV1Exception.notFound("We could not find that account."));
        if (user.getEmailVerifiedAt() != null) {
            throw new ApiV1Exception(HttpStatus.CONFLICT, "VERIFICATION_ALREADY_USED", "That email is already verified.");
        }
        emailOtpService.verifyCode(user, EmailOtpService.PURPOSE_EMAIL_VERIFICATION, body.code());
        user.setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
        userRepository.save(user);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/verify-phone")
    public ResponseEntity<Void> verifyPhone(@RequestBody VerifyPhoneBody body, Authentication authentication) {
        checkCode(body == null ? null : body.code());
        String phone = body == null ? null : normalizeGhPhone(body.phone());
        if (phone == null) {
            throw ApiV1Exception.validationField("phone", "Enter a valid Ghana phone number.");
        }
        if (body != null && "PHONE_CHANGE".equals(body.purpose())) {
            User user = ApiV1UserMapper.requireUser(userRepository, authentication);
            emailOtpService.verifyCode(user, EmailOtpService.PURPOSE_PHONE_CHANGE, body.code());
            user.setPhoneNumber(phone);
            user.setPhoneVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
            userRepository.save(user);
            return ResponseEntity.noContent().build();
        }
        User user = userRepository.findByPhoneNumber(phone)
                .orElseThrow(() -> ApiV1Exception.notFound("We could not find that account."));
        // Verification is real on every path: check the latest SMS/voice
        // code for this phone before marking it verified.
        emailOtpService.verifyCode(user, EmailOtpService.PURPOSE_PHONE_CHANGE, body.code());
        user.setPhoneVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
        userRepository.save(user);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/resend")
    public Map<String, Object> resend(
            @RequestBody(required = false) ResendBody body, Authentication authentication) {
        String channel = body == null || body.channel() == null
                ? "EMAIL"
                : body.channel().trim().toUpperCase();
        String purpose = body != null && "EMAIL_CHANGE".equalsIgnoreCase(body.purpose())
                ? EmailOtpService.PURPOSE_EMAIL_CHANGE
                : EmailOtpService.PURPOSE_EMAIL_VERIFICATION;
        String target = body == null || body.target() == null ? "" : body.target().trim().toLowerCase();

        if ("SMS".equals(channel) || "VOICE".equals(channel)) {
            // SMS/voice codes go to the phone already on the account; the
            // request target remains the account email so the UI needs no
            // extra input. Voice needs no registered SMS sender ID.
            User phoneUser = EmailOtpService.PURPOSE_EMAIL_CHANGE.equals(purpose)
                    ? ApiV1UserMapper.requireUser(userRepository, authentication)
                    : userRepository.findByEmailIgnoreCase(target).orElse(null);
            if (phoneUser == null || !StringUtils.hasText(phoneUser.getPhoneNumber())) {
                // Neutral: never reveal whether the account/number exists.
                return Map.of("retryAfterSeconds", 30);
            }
            if (emailOtpService.hasRecentCode(phoneUser, purpose, Duration.ofSeconds(30))) {
                throw ApiV1Exception.rateLimited("Wait a moment before requesting another code.", 30);
            }
            emailOtpService.sendCode(phoneUser, purpose, phoneUser.getPhoneNumber(), channel);
            return Map.of("retryAfterSeconds", 30);
        }
        if (!"EMAIL".equals(channel)) {
            return Map.of("retryAfterSeconds", 30);
        }

        User user;
        if (EmailOtpService.PURPOSE_EMAIL_CHANGE.equals(purpose)) {
            user = ApiV1UserMapper.requireUser(userRepository, authentication);
            if (target.isBlank()) {
                target = user.getEmail();
            }
        } else {
            Optional<User> found = target.isBlank()
                    ? Optional.empty()
                    : userRepository.findByEmailIgnoreCase(target);
            if (found.isEmpty()) {
                // Neutral: never reveal whether the account exists.
                return Map.of("retryAfterSeconds", 30);
            }
            user = found.get();
        }
        if (emailOtpService.hasRecentCode(user, purpose, Duration.ofSeconds(30))) {
            throw ApiV1Exception.rateLimited("Wait a moment before requesting another code.", 30);
        }
        emailOtpService.sendCode(user, purpose, target, EmailOtpService.CHANNEL_EMAIL);
        return Map.of("retryAfterSeconds", 30);
    }

    // --------------------------------------------------------------- passwords

    @PostMapping("/password/forgot")
    public ResponseEntity<Void> forgotPassword(@RequestBody ForgotBody body) {
        String email = body == null || body.email() == null ? "" : body.email().trim().toLowerCase();
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            String rawToken = UUID.randomUUID().toString();
            PasswordResetToken token = new PasswordResetToken();
            token.setUser(user);
            token.setTokenHash(jwtTokenProvider.sha256Hex(rawToken));
            token.setExpiresAt(LocalDateTime.now(ZoneOffset.UTC).plusMinutes(30));
            passwordResetTokenRepository.save(token);
            emailOtpService.sendPasswordResetEmail(user, rawToken);
        });
        // Neutral response either way: never reveal whether the account exists.
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/password/reset")
    public ResponseEntity<Void> resetPassword(@RequestBody ResetBody body) {
        if (body == null || !StringUtils.hasText(body.token())) {
            throw ApiV1Exception.validationField("token", "Enter the reset code from your email.");
        }
        if (body.newPassword() == null || body.newPassword().length() < 8 || body.newPassword().length() > 64) {
            throw ApiV1Exception.validationField("newPassword", "New password: 8 to 64 characters.");
        }
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        PasswordResetToken token = passwordResetTokenRepository
                .findByTokenHash(jwtTokenProvider.sha256Hex(body.token().trim()))
                .filter(t -> t.isUsable(now))
                .orElseThrow(() -> new ApiV1Exception(
                        HttpStatus.GONE, "TOKEN_EXPIRED", "That reset link has expired or was already used. Request a new one."));
        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(body.newPassword()));
        userRepository.save(user);
        token.setUsedAt(now);
        passwordResetTokenRepository.save(token);
        userSessionRepository.revokeAllActiveSessionsForUser(user.getId(), now);
        jwtTokenProvider.revokeAllTokensIssuedBefore(user.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/password/change")
    public ResponseEntity<Void> changePassword(@RequestBody ChangePasswordBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        List<ApiV1Exception.FieldError> errors = new ArrayList<>();
        if (body == null || !StringUtils.hasText(body.currentPassword())
                || !passwordEncoder.matches(body.currentPassword(), user.getPasswordHash())) {
            errors.add(new ApiV1Exception.FieldError("currentPassword", "That password is not right."));
        }
        if (body == null || body.newPassword() == null || body.newPassword().length() < 8 || body.newPassword().length() > 64) {
            errors.add(new ApiV1Exception.FieldError("newPassword", "New password: 8 to 64 characters."));
        }
        if (!errors.isEmpty()) {
            throw ApiV1Exception.validation(errors);
        }
        user.setPasswordHash(passwordEncoder.encode(body.newPassword()));
        userRepository.save(user);
        // Other sessions die with the old password; this request's token
        // was issued before the cutoff, so the client must sign in again
        // (it holds no refresh rotation here by design).
        userSessionRepository.revokeAllActiveSessionsForUser(user.getId(), LocalDateTime.now(ZoneOffset.UTC));
        jwtTokenProvider.revokeAllTokensIssuedBefore(user.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/email/change")
    public ResponseEntity<Void> requestEmailChange(@RequestBody EmailChangeBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        String newEmail = body == null || body.newEmail() == null ? "" : body.newEmail().trim().toLowerCase();
        if (!EMAIL_PATTERN.matcher(newEmail).matches()) {
            throw ApiV1Exception.validationField("email", "Enter a valid email address.");
        }
        if (!newEmail.equalsIgnoreCase(user.getEmail()) && userRepository.existsByEmailIgnoreCase(newEmail)) {
            throw new ApiV1Exception(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email address already exists.");
        }
        emailOtpService.sendCode(user, EmailOtpService.PURPOSE_EMAIL_CHANGE, newEmail, EmailOtpService.CHANNEL_EMAIL);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/phone/change")
    public ResponseEntity<Void> requestPhoneChange(@RequestBody PhoneChangeBody body, Authentication authentication) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        String phone = body == null ? null : normalizeGhPhone(body.newPhone());
        if (phone == null) {
            throw ApiV1Exception.validationField("phone", "Enter a valid Ghana phone number.");
        }
        if (!phone.equals(user.getPhoneNumber()) && userRepository.existsByPhoneNumber(phone)) {
            throw new ApiV1Exception(HttpStatus.CONFLICT, "PHONE_TAKEN", "An account with this phone number already exists.");
        }
        emailOtpService.sendCode(user, EmailOtpService.PURPOSE_PHONE_CHANGE, phone, EmailOtpService.CHANNEL_SMS);
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------------- sessions

    @GetMapping("/sessions")
    public List<Map<String, Object>> sessions(Authentication authentication, HttpServletRequest httpRequest) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        Integer currentId = currentSessionId(user, httpRequest);
        return activeSessions(user).stream()
                .sorted(Comparator.comparing(UserSession::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(s -> sessionMap(s, s.getId().equals(currentId)))
                .toList();
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<Void> revokeSession(
            @PathVariable String id, Authentication authentication, HttpServletRequest httpRequest) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        Integer sessionId = parseSessionId(id);
        UserSession session = userSessionRepository.findById(sessionId)
                .filter(s -> s.getUser().getId().equals(user.getId()) && s.getRevokedAt() == null)
                .orElseThrow(() -> ApiV1Exception.notFound("Session not found."));
        if (session.getId().equals(currentSessionId(user, httpRequest))) {
            throw ApiV1Exception.validationField("session", "Sign out of this device from the menu above.");
        }
        session.setRevokedAt(LocalDateTime.now(ZoneOffset.UTC));
        userSessionRepository.save(session);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sessions/revoke-others")
    public ResponseEntity<Void> revokeOtherSessions(Authentication authentication, HttpServletRequest httpRequest) {
        User user = ApiV1UserMapper.requireUser(userRepository, authentication);
        Integer currentId = currentSessionId(user, httpRequest);
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        for (UserSession session : activeSessions(user)) {
            if (!session.getId().equals(currentId)) {
                session.setRevokedAt(now);
                userSessionRepository.save(session);
            }
        }
        return ResponseEntity.noContent().build();
    }

    // ----------------------------------------------------------------- helpers

    private Map<String, Object> authBody(AuthResponse auth, User user) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("accessToken", auth.getAccessToken());
        out.put("expiresIn", auth.getExpiresIn());
        out.put("user", ApiV1UserMapper.toFrontendUser(user));
        return out;
    }

    private List<UserSession> activeSessions(User user) {
        return userSessionRepository.findByUserIdAndRevokedAtIsNull(user.getId()).stream()
                .filter(UserSession::isActive)
                .toList();
    }

    private Integer currentSessionId(User user, HttpServletRequest httpRequest) {
        String token = readCookie(httpRequest);
        if (StringUtils.hasText(token)) {
            Optional<UserSession> byCookie = userSessionRepository
                    .findByRefreshTokenHash(jwtTokenProvider.sha256Hex(token.trim()))
                    .filter(s -> s.getUser().getId().equals(user.getId()));
            if (byCookie.isPresent()) {
                return byCookie.get().getId();
            }
        }
        return activeSessions(user).stream()
                .max(Comparator.comparing(UserSession::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(UserSession::getId)
                .orElse(null);
    }

    private Map<String, Object> sessionMap(UserSession session, boolean current) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", String.valueOf(session.getId()));
        out.put("deviceLabel", session.getDeviceLabel() != null ? session.getDeviceLabel() : "Web browser");
        out.put("userAgent", session.getUserAgent());
        out.put("current", current);
        out.put("createdAt", session.getCreatedAt() == null ? null : session.getCreatedAt().toString());
        out.put("expiresAt", session.getExpiresAt() == null ? null : session.getExpiresAt().toString());
        return out;
    }

    private Integer parseSessionId(String id) {
        try {
            return Integer.parseInt(id);
        } catch (NumberFormatException ex) {
            throw ApiV1Exception.notFound("Session not found.");
        }
    }

    private void checkCode(String code) {
        // Format gate only; expiry/attempt rules live in EmailOtpService.
        if (code == null || !code.matches("\\d{6}")) {
            throw ApiV1Exception.validationField("code", "Enter the 6-digit code from your email.");
        }
    }

    private boolean blankOrTooLong(String value, int max) {
        return value == null || value.trim().isEmpty() || value.trim().length() > max;
    }

    static String normalizeGhPhone(String raw) {
        if (raw == null) {
            return null;
        }
        String s = raw.trim().replace(" ", "").replace("-", "");
        if (s.matches("\\+233\\d{9}")) {
            return s;
        }
        if (s.matches("0\\d{9}")) {
            return "+233" + s.substring(1);
        }
        if (s.matches("233\\d{9}")) {
            return "+" + s;
        }
        return null;
    }

    private String clientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwardedFor)) {
            return forwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private String extractBearer(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        return header != null && header.startsWith("Bearer ") ? header.substring(7).trim() : null;
    }

    /**
     * Leniently reads an optional {refreshToken} JSON body for cookie-less
     * clients. Axios sends body-less POSTs as application/x-www-form-urlencoded,
     * which @RequestBody would reject with 415 before reaching this controller,
     * so the body is parsed manually and any parse failure simply means "no token".
     */
    private String readBodyRefreshToken(HttpServletRequest request) {
        try {
            byte[] bytes = request.getInputStream().readAllBytes();
            if (bytes.length == 0) {
                return null;
            }
            JsonNode node = objectMapper.readTree(bytes);
            JsonNode token = node == null ? null : node.get("refreshToken");
            return token != null && token.isTextual() ? token.asText() : null;
        } catch (Exception ex) {
            return null;
        }
    }

    private String readCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (REFRESH_COOKIE.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private void setRefreshCookie(HttpServletResponse response, String rawToken) {
        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, rawToken)
                .httpOnly(true)
                .path("/api/v1/auth")
                .sameSite("Lax")
                .maxAge(Duration.ofMillis(jwtTokenProvider.getRefreshTokenExpirationMs()))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, "")
                .httpOnly(true)
                .path("/api/v1/auth")
                .sameSite("Lax")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
