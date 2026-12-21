package com.example.artship.features.user.service;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class UserSearchServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private AccountDeletionService accountDeletionService;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(
                userRepository,
                accountDeletionService
        );
    }

    @Test
    void searchByUsernameShouldReturnOnlyPublicUsers() {
        PageRequest pageable = PageRequest.of(0, 20);

        User publicUser = new User(
                "testuser",
                "test@example.com",
                "hashed-password"
        );

        Page<User> expectedPage = new PageImpl<>(
                List.of(publicUser),
                pageable,
                1
        );

        when(userRepository
                .searchPublicUsers(
                        "test",
                        pageable
                ))
                .thenReturn(expectedPage);

        Page<User> result = userService.searchByUsername(
                "test",
                pageable
        );

        assertEquals(1, result.getTotalElements());
        assertEquals("testuser", result.getContent().get(0).getUsername());

        verify(userRepository)
                .searchPublicUsers(
                        "test",
                        pageable
                );
    }

    @Test
    void searchByUsernameShouldTrimQuery() {
        PageRequest pageable = PageRequest.of(0, 20);

        when(userRepository
                .searchPublicUsers(
                        "test",
                        pageable
                ))
                .thenReturn(Page.empty(pageable));

        userService.searchByUsername("  test  ", pageable);

        verify(userRepository)
                .searchPublicUsers(
                        "test",
                        pageable
                );
    }

    @Test
    void searchByUsernameShouldRejectBlankQuery() {
        PageRequest pageable = PageRequest.of(0, 20);

        assertThrows(
                IllegalArgumentException.class,
                () -> userService.searchByUsername("   ", pageable)
        );
    }
}

