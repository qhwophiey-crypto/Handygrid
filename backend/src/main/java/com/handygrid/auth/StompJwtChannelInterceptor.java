package com.handygrid.auth;

import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Owner: Member 9
 * Purpose: Validates JWTs on STOMP CONNECT and attaches an Authentication as the
 * WebSocket session principal. This closes the security gap left by the HTTP-level
 * permitAll on /ws/**: without it, any unauthenticated client could subscribe to
 * user queues and call signaling destinations.
 *
 * Convention mirrors JwtAuthenticationFilter: principal name = user email, and
 * authorities are ROLE_&lt;CODE&gt; built from the user's roles. Clients must send
 * the token as a native STOMP header: Authorization: Bearer &lt;access-token&gt;.
 * A CONNECT without a valid token is rejected with an ERROR frame.
 *
 * Messages other than CONNECT pass through untouched; per-destination authorization
 * (conversation/call membership) is enforced in the services behind @MessageMapping.
 */
@Component
public class StompJwtChannelInterceptor implements ChannelInterceptor {

    private final JwtTokenProvider jwtTokenProvider;
    private final UserRepository userRepository;

    public StompJwtChannelInterceptor(JwtTokenProvider jwtTokenProvider,
                                      UserRepository userRepository) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.userRepository = userRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || !StompCommand.CONNECT.equals(accessor.getCommand())) {
            return message;
        }

        String authorization = accessor.getFirstNativeHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new MessagingException("Missing or malformed Authorization header on STOMP CONNECT");
        }
        String token = authorization.substring("Bearer ".length()).trim();
        if (!jwtTokenProvider.validateToken(token)
                || "REFRESH".equals(jwtTokenProvider.getTokenType(token))) {
            throw new MessagingException("Invalid or expired authentication token");
        }

        // Admin-store tokens (typ=admin) connect with the claim principal and
        // role; no users-table lookup or account-status check applies to them.
        if (jwtTokenProvider.isAdminToken(token)) {
            String email = jwtTokenProvider.getEmailFromToken(token);
            String role = jwtTokenProvider.getAdminRoleFromToken(token);
            if (role == null || role.isBlank()) {
                role = "ADMIN";
            }
            List<SimpleGrantedAuthority> adminAuthorities = List.of(
                    new SimpleGrantedAuthority("ROLE_" + role.toUpperCase()),
                    new SimpleGrantedAuthority(JwtAuthenticationFilter.ADMIN_TOKEN_AUTHORITY));
            accessor.setUser(new UsernamePasswordAuthenticationToken(email, null, adminAuthorities));
            return message;
        }

        String email = jwtTokenProvider.getEmailFromToken(token);
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new MessagingException("Unknown user"));

        // Same account-status policy as JwtAuthenticationFilter.
        if (!"ACTIVE".equalsIgnoreCase(user.getAccountStatus())
                && !"PENDING".equalsIgnoreCase(user.getAccountStatus())) {
            throw new MessagingException("Account is not permitted to connect");
        }

        // Mirrors JwtAuthenticationFilter: users-table ADMIN roles are stripped.
        List<SimpleGrantedAuthority> authorities = user.getRoles().stream()
                .map(role -> role.getCode().toUpperCase())
                .filter(code -> !"ADMIN".equals(code) && !"SUPER_ADMIN".equals(code))
                .map(code -> new SimpleGrantedAuthority("ROLE_" + code))
                .collect(Collectors.toList());
        accessor.setUser(new UsernamePasswordAuthenticationToken(user.getEmail(), null, authorities));
        return message;
    }
}