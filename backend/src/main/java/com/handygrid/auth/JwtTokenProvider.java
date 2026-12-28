package com.handygrid.auth;

import com.handygrid.admin.entity.AdminUser;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Date;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Owner: Member 6
 * Purpose: JWT generation, signing, parsing, hashing, and validation helper.
 */
@Component
public class JwtTokenProvider {

    /** Claim value marking a token minted for the separate admin account store. */
    public static final String ADMIN_TOKEN_TYP = "admin";

    private final SecretKey signingKey;
    private final long accessTokenExpirationMs;
    private final long refreshTokenExpirationMs;
    private final Map<String, Long> revokedAccessTokens = new ConcurrentHashMap<>();
    /**
     * Per-user "tokens issued before" cutoff (epoch millis), set when a
     * password reset or change must kill outstanding stateless access
     * tokens. In-memory like the revocation list; a restart clears both,
     * which is acceptable for access-token lifetimes. The filter checks
     * iat against this cutoff for customer tokens.
     */
    private final Map<Integer, Long> userTokenCutoffs = new ConcurrentHashMap<>();

    public JwtTokenProvider(
            @Value("${app.jwt.secret:replace-with-a-strong-256-bit-secret}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long accessTokenExpirationMs,
            @Value("${app.jwt.refresh-expiration-ms:604800000}") long refreshTokenExpirationMs
    ) {
        this.signingKey = Keys.hmacShaKeyFor(derive256BitKey(secret));
        this.accessTokenExpirationMs = accessTokenExpirationMs;
        this.refreshTokenExpirationMs = refreshTokenExpirationMs;
    }

    public String generateAccessToken(User user) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + accessTokenExpirationMs);
        List<String> roleCodes = user.getRoles().stream()
                .map(Role::getCode)
                .collect(Collectors.toList());

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("publicId", user.getPublicId())
                .claim("roles", roleCodes)
                .claim("role", user.getPrimaryFrontendRole())
                .claim("tokenType", "ACCESS")
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(signingKey)
                .compact();
    }

    /**
     * Mints an admin-store token: standard sub/iat/exp plus {@code typ=admin},
     * {@code adminId} (the admin's publicId) and {@code role}
     * (ADMIN/SUPER_ADMIN). Customer token generation is untouched; the filter
     * branches on {@code typ} and never lets these tokens onto customer APIs.
     */
    public String generateAdminToken(AdminUser admin) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + accessTokenExpirationMs);

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(admin.getEmail())
                .claim("typ", ADMIN_TOKEN_TYP)
                .claim("adminId", admin.getPublicId())
                .claim("role", admin.getRole())
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(signingKey)
                .compact();
    }

    /**
     * The {@code tokenType} claim ("ACCESS" or "REFRESH"), or null when the
     * token carries none (admin tokens use {@code typ} instead). Token-type
     * confusion must be rejected by callers: a REFRESH token presented as a
     * Bearer access token is not authenticated by the filter.
     */
    public String getTokenType(String token) {
        try {
            Object type = parseClaims(token).get("tokenType");
            return type == null ? null : String.valueOf(type);
        } catch (JwtException | IllegalArgumentException ex) {
            return null;
        }
    }

    public boolean isAdminToken(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        try {
            return ADMIN_TOKEN_TYP.equals(String.valueOf(parseClaims(token).get("typ")));
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    public String getAdminIdFromToken(String token) {
        Object adminId = parseClaims(token).get("adminId");
        return adminId == null ? null : String.valueOf(adminId);
    }

    public String getAdminRoleFromToken(String token) {
        Object role = parseClaims(token).get("role");
        return role == null ? null : String.valueOf(role);
    }

    public String generateRefreshToken(User user) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + refreshTokenExpirationMs);

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("publicId", user.getPublicId())
                .claim("tokenType", "REFRESH")
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(signingKey)
                .compact();
    }

    public boolean validateToken(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        try {
            Claims claims = parseClaims(token);
            String tokenHash = sha256Hex(token);
            if (revokedAccessTokens.containsKey(tokenHash)) {
                return false;
            }
            if (!claims.getExpiration().after(new Date())) {
                return false;
            }
            Object userId = claims.get("userId");
            if (userId instanceof Number number) {
                Long cutoff = userTokenCutoffs.get(number.intValue());
                if (cutoff != null && claims.getIssuedAt() != null
                        && claims.getIssuedAt().getTime() < cutoff) {
                    return false;
                }
            }
            return true;
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    public String getEmailFromToken(String token) {
        return parseClaims(token).getSubject();
    }

    public Integer getUserIdFromToken(String token) {
        Object userId = parseClaims(token).get("userId");
        if (userId instanceof Number number) {
            return number.intValue();
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    public List<String> getRolesFromToken(String token) {
        Object roles = parseClaims(token).get("roles");
        if (roles instanceof List<?> list) {
            return list.stream().map(String::valueOf).collect(Collectors.toList());
        }
        return List.of();
    }

    /**
     * Invalidates every customer token issued for this user before now.
     * Used after a password reset or change so stolen access tokens die
     * immediately instead of living out their full expiry.
     */
    public void revokeAllTokensIssuedBefore(Integer userId) {
        if (userId != null) {
            userTokenCutoffs.put(userId, System.currentTimeMillis());
        }
    }

    public void revokeAccessToken(String token) {
        if (token == null || token.isBlank()) {
            return;
        }
        try {
            Claims claims = parseClaims(token);
            revokedAccessTokens.put(sha256Hex(token), claims.getExpiration().getTime());
            long now = System.currentTimeMillis();
            revokedAccessTokens.entrySet().removeIf(entry -> entry.getValue() < now);
        } catch (JwtException | IllegalArgumentException ignored) {
            // Token is already invalid or expired
        }
    }

    public long getAccessTokenExpirationMs() {
        return accessTokenExpirationMs;
    }

    public long getRefreshTokenExpirationMs() {
        return refreshTokenExpirationMs;
    }

    public String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private static byte[] derive256BitKey(String secret) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return digest.digest((secret != null ? secret : "handygrid-default-secret").getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }
}
