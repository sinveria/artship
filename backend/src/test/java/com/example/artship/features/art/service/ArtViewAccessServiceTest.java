package com.example.artship.features.art.service;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.permission.service.PermissionService;
import com.example.artship.features.storage.service.StoredImageService;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ArtViewAccessServiceTest {

    @Mock
    private ArtRepository artRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PermissionService permissionService;

    @Mock
    private StoredImageService storedImageService;

    @InjectMocks
    private ArtService artService;

    @Test
    void getArtByIdForViewingShouldCheckViewPermission() {
        Art art = new Art();

        when(artRepository.findWithAuthorById(7L))
                .thenReturn(Optional.of(art));

        Art result = artService.getArtByIdForViewing(7L);

        assertSame(art, result);

        verify(artRepository).findWithAuthorById(7L);
        verify(permissionService).checkArtViewAccess(art);
    }

    @Test
    void getArtByIdForViewingShouldPropagateAccessDenied() {
        Art art = new Art();

        when(artRepository.findWithAuthorById(7L))
                .thenReturn(Optional.of(art));

        doThrow(new AccessDeniedException("Forbidden"))
                .when(permissionService)
                .checkArtViewAccess(art);

        assertThrows(
                AccessDeniedException.class,
                () -> artService.getArtByIdForViewing(7L)
        );

        verify(artRepository).findWithAuthorById(7L);
        verify(permissionService).checkArtViewAccess(art);
    }

    @Test
    void getArtByIdForViewingShouldThrowWhenArtDoesNotExist() {
        when(artRepository.findWithAuthorById(7L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> artService.getArtByIdForViewing(7L)
        );
    }
}
