package com.handygrid.config;

import com.handygrid.admin.AdminUserRepository;
import com.handygrid.admin.entity.AdminUser;
import com.handygrid.location.CityRepository;
import com.handygrid.location.RegionRepository;
import com.handygrid.provider.ProviderRepository;
import com.handygrid.service.ServiceRepository;
import com.handygrid.user.RoleRepository;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.Role;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The bootstrap admin now lives in the separate admin_users store as a
 * SUPER_ADMIN (never a users-table row). DataInitializer must mark it
 * email-verified both on creation and when backfilling a pre-existing
 * unverified seed admin.
 */
class DataInitializerAdminVerificationTest {

    private final RoleRepository roleRepository = mock(RoleRepository.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final AdminUserRepository adminUserRepository = mock(AdminUserRepository.class);
    private final PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);

    private DataInitializer initializer() {
        when(roleRepository.findByCodeIgnoreCase(anyString()))
                .thenAnswer(inv -> Optional.of(new Role(inv.getArgument(0), "name", "description")));
        when(passwordEncoder.encode(anyString())).thenReturn("encoded");
        return new DataInitializer(
                roleRepository,
                userRepository,
                adminUserRepository,
                passwordEncoder,
                mock(RegionRepository.class),
                mock(CityRepository.class),
                mock(ServiceRepository.class),
                mock(ProviderRepository.class),
                mock(JdbcTemplate.class),
                false,
                "admin@handygrid.gh",
                "test-password");
    }

    @Test
    void newDefaultAdmin_isSeededAsVerifiedSuperAdminInAdminStore() {
        when(adminUserRepository.existsByEmailIgnoreCase("admin@handygrid.gh")).thenReturn(false);

        initializer().run();

        ArgumentCaptor<AdminUser> captor = ArgumentCaptor.forClass(AdminUser.class);
        verify(adminUserRepository).save(captor.capture());
        assertThat(captor.getValue().getEmail()).isEqualTo("admin@handygrid.gh");
        assertThat(captor.getValue().getRole()).isEqualTo(AdminUser.ROLE_SUPER_ADMIN);
        assertThat(captor.getValue().getEmailVerifiedAt()).isNotNull();
        // The users table must no longer receive the seed admin.
        verify(userRepository, never()).save(any(com.handygrid.user.entity.User.class));
    }

    @Test
    void existingUnverifiedDefaultAdmin_isBackfilledEmailVerified() {
        AdminUser existing = new AdminUser();
        existing.setEmail("admin@handygrid.gh");
        existing.setEmailVerifiedAt(null);
        when(adminUserRepository.existsByEmailIgnoreCase("admin@handygrid.gh")).thenReturn(true);
        when(adminUserRepository.findByEmailIgnoreCase("admin@handygrid.gh")).thenReturn(Optional.of(existing));

        initializer().run();

        verify(adminUserRepository).save(existing);
        assertThat(existing.getEmailVerifiedAt()).isNotNull();
    }
}
