package com.handygrid.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CurrentUserResolverTest {

    @Mock private UserRepository userRepository;

    private CurrentUserResolver resolver;

    @BeforeEach
    void setUp() {
        resolver = new CurrentUserResolver(userRepository);
    }

    private Authentication auth(String email, String... roles) {
        List<SimpleGrantedAuthority> authorities = java.util.Arrays.stream(roles)
                .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
        return new UsernamePasswordAuthenticationToken(email, null, authorities);
    }

    @Test
    void hasRoleMatchesAuthoritiesCaseInsensitively() {
        Authentication customer = auth("a@example.com", "customer");
        assertThat(resolver.hasRole(customer, "CUSTOMER")).isTrue();
        assertThat(resolver.hasRole(customer, "PROVIDER")).isFalse();
        assertThat(resolver.hasRole(null, "CUSTOMER")).isFalse();
    }

    @Test
    void requireUserReturnsLinkedUsersRow() {
        User user = new User();
        user.setEmail("provider@example.com");
        when(userRepository.findByEmailIgnoreCase("provider@example.com")).thenReturn(Optional.of(user));

        assertThat(resolver.requireUser(auth("provider@example.com", "PROVIDER"))).isSameAs(user);
    }

    @Test
    void requireUserRejectsUnauthenticatedAndUnknownPrincipals() {
        assertThatThrownBy(() -> resolver.requireUser(null))
                .isInstanceOf(ResponseStatusException.class);
        when(userRepository.findByEmailIgnoreCase("ghost@example.com")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> resolver.requireUser(auth("ghost@example.com", "CUSTOMER")))
                .isInstanceOf(ResponseStatusException.class);
    }
}
