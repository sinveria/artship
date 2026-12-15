package com.example.artship.features.permission.service;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PermissionServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private PermissionService permissionService;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void publicArtShouldBeViewableWithoutAuthentication() {
        Art art = new Art();
        art.setIsPublicFlag(true);
        SecurityContextHolder.clearContext();

        assertDoesNotThrow(() -> permissionService.checkArtViewAccess(art));
        verifyNoInteractions(userRepository);
    }

    @Test
    void privateArtShouldBeViewableByOwner() {
        User owner = new User(10L);
        Art art = new Art("Private", "image.png", owner);
        art.setIsPublicFlag(false);
        authenticate("owner");
        when(userRepository.findByUsername("owner")).thenReturn(Optional.of(new User(10L)));

        assertDoesNotThrow(() -> permissionService.checkArtViewAccess(art));
        verify(userRepository).findByUsername("owner");
    }

    @Test
    void privateArtShouldNotBeViewableByAnotherUser() {
        User owner = new User(10L);
        Art art = new Art("Private", "image.png", owner);
        art.setIsPublicFlag(false);
        authenticate("another-user");
        when(userRepository.findByUsername("another-user")).thenReturn(Optional.of(new User(20L)));

        assertThrows(AccessDeniedException.class,
                () -> permissionService.checkArtViewAccess(art));
    }

    @Test
    void privateArtShouldNotBeViewableAnonymously() {
        Art art = new Art("Private", "image.png", new User(10L));
        art.setIsPublicFlag(false);
        SecurityContextHolder.getContext().setAuthentication(
                new AnonymousAuthenticationToken("key", "anonymousUser",
                        List.of(new SimpleGrantedAuthority("ROLE_ANONYMOUS"))));

        assertThrows(AccessDeniedException.class,
                () -> permissionService.checkArtViewAccess(art));
        verifyNoInteractions(userRepository);
    }

    private void authenticate(String username) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(username, null, List.of()));
    }
}
