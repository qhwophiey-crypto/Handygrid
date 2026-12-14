package com.handygrid.config;

import com.handygrid.auth.StompJwtChannelInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * Owner: Member 1 (Foundation / Integration) & Member 9 (Messaging / Calls / Tracking)
 * Purpose: WebSocket and STOMP message broker configuration for live chat, call
 * signaling, and tracking.
 *
 * Transport: native WebSocket endpoint at /ws with SockJS fallback for
 * browser clients that need it. HTTP-level /ws/** is permitAll in SecurityConfig because
 * the handshake itself carries no token; authentication happens on STOMP CONNECT
 * via StompJwtChannelInterceptor, which rejects unauthenticated sessions.
 *
 * Destination layout:
 * - /user/{email}/queue/messages   server pushes new chat messages (per-user queue)
 * - /app/calls/{publicId}/signal   client sends call signaling (Task: audio calls)
 * - /user/{email}/queue/calls      server relays signaling to the other participant
 *
 * convertAndSendToUser targets the session principal name, which the CONNECT
 * interceptor sets to the user's email.
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    public static final String ENDPOINT_PATH = "/ws";
    public static final String TOPIC_PREFIX = "/topic";
    public static final String QUEUE_PREFIX = "/queue";
    public static final String APPLICATION_PREFIX = "/app";
    public static final String USER_DESTINATION_PREFIX = "/user";

    private final StompJwtChannelInterceptor stompJwtChannelInterceptor;

    public WebSocketConfig(StompJwtChannelInterceptor stompJwtChannelInterceptor) {
        this.stompJwtChannelInterceptor = stompJwtChannelInterceptor;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker(TOPIC_PREFIX, QUEUE_PREFIX);
        registry.setApplicationDestinationPrefixes(APPLICATION_PREFIX);
        registry.setUserDestinationPrefix(USER_DESTINATION_PREFIX);
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // SockJS fallback included: dashboard-ts connects with a SockJS
        // client, native WebSocket clients keep working on the same path.
        registry.addEndpoint(ENDPOINT_PATH)
                .setAllowedOriginPatterns("*")
                .withSockJS();
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(stompJwtChannelInterceptor);
    }
}