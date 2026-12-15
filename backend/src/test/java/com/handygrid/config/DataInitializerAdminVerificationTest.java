package com.handygrid.config;

import com.handygrid.location.CityRepository;
import com.handygrid.location.RegionRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.user.RoleRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The default seed admin is a trusted account whose mailbox may not exist, so
 * DataInitializer must mark it email-verified both on creation and when
 * backfilling a pre-existing unverified seed admin.
 */
class DataInitializerAdminVerificationTest {

    private final RoleRepository roleRepository = mock(RoleRepository.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);

    private DataInitializer initializer() {
        when(roleRepository.findByCodeIgnoreCase(anyString()))
                .thenAnswer(inv -> Optional.of(new Role(inv.getArgument(0), "name", "description")));
        when(passwordEncoder.encode(anyString())).thenReturn("encoded");
        return new DataInitializer(
                roleRepository,
                userRepository,
                passwordEncoder,
                mock(RegionRepository.class),
                mock(CityRepository.class),
                mock(ServiceRepository.class),
                mock(JdbcTemplate.class),
                false,
                "admin@handygrid.gh",
                "test-password");
    }

    @Test
    void newDefaultAdmin_isSeededEmailVerified() {
        when(userRepository.existsByEmailIgnoreCase("admin@handygrid.gh")).thenReturn(false);

        initializer().run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertThat(captor.getValue().getEmail()).isEqualTo("admin@handygrid.gh");
        assertThat(captor.getValue().getEmailVerifiedAt()).isNotNull();
    }

    @Test
    void existingUnverifiedDefaultAdmin_isBackfilledEmailVerified() {
        User existing = new User();
        existing.setEmail("admin@handygrid.gh");
        existing.setEmailVerifiedAt(null);
        when(userRepository.existsByEmailIgnoreCase("admin@handygrid.gh")).thenReturn(true);
        when(userRepository.findByEmailIgnoreCase("admin@handygrid.gh")).thenReturn(Optional.of(existing));

        initializer().run();

        verify(userRepository).save(existing);
        assertThat(existing.getEmailVerifiedAt()).isNotNull();
    }
}
