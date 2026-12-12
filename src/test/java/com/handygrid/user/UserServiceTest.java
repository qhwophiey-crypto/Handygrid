
package com.handygrid.user;

import com.handygrid.user.dto.UserProfileDto;
import com.handygrid.user.entity.User;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private UserService userService;

    @Test
    void searchUsers_returnsMatchingUsers() {

        User user = new User();
        user.setPublicId("USR-123456");
        user.setEmail("ama@example.com");
        user.setFirstName("Ama");
        user.setLastName("Mensah");

        PageRequest pageable = PageRequest.of(0, 20);

        when(userRepository.searchActiveUsers("Ama", pageable))
                .thenReturn(new PageImpl<>(List.of(user)));

        Page<UserProfileDto> result =
                userService.searchUsers("Ama", pageable);

        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).getEmail())
                .isEqualTo("ama@example.com");

        verify(userRepository).searchActiveUsers("Ama", pageable);
    }

    @Test
    void searchUsers_handlesEmptyKeyword() {

        PageRequest pageable = PageRequest.of(0, 20);

        when(userRepository.searchActiveUsers(null, pageable))
                .thenReturn(new PageImpl<>(List.of()));

        Page<UserProfileDto> result =
                userService.searchUsers(" ", pageable);

        assertThat(result.getContent()).isEmpty();

        verify(userRepository).searchActiveUsers(null, pageable);
    }
}
