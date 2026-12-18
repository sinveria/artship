package com.example.artship.features.storage.service;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.storage.model.StoredImage;
import com.example.artship.entities.storage.repository.StoredImageRepository;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class StoredImageServiceTest {

    @Mock
    private StoredImageRepository storedImageRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ArtRepository artRepository;

    @Mock
    private S3StorageService s3StorageService;

    @InjectMocks
    private StoredImageService storedImageService;

    private User currentUser;

    @BeforeEach
    void setUp() {
        currentUser = new User(1L);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateCurrentUser() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "test-user",
                        null,
                        List.of()
                )
        );

        when(userRepository.findByUsername("test-user"))
                .thenReturn(Optional.of(currentUser));
    }

    @Test
    void uploadShouldStoreImageAndMetadata() {
        authenticateCurrentUser();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                new byte[]{1, 2, 3}
        );

        when(s3StorageService.upload(file))
                .thenReturn("image-key.png");

        when(storedImageRepository.save(any(StoredImage.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        StoredImage result = storedImageService.upload(file);

        assertNotNull(result);
        assertEquals("image-key.png", result.getStorageKey());
        assertEquals("image/png", result.getContentType());
        assertEquals(3L, result.getFileSize());
        assertEquals(currentUser, result.getOwner());

        verify(s3StorageService).upload(file);
        verify(storedImageRepository).save(any(StoredImage.class));
    }

    @Test
    void uploadShouldDeleteS3ObjectWhenMetadataSaveFails() {
        authenticateCurrentUser();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                new byte[]{1, 2, 3}
        );

        RuntimeException saveException
                = new RuntimeException("Database error");

        when(s3StorageService.upload(file))
                .thenReturn("image-key.png");

        when(storedImageRepository.save(any(StoredImage.class)))
                .thenThrow(saveException);

        RuntimeException exception = assertThrows(
                RuntimeException.class,
                () -> storedImageService.upload(file)
        );

        assertEquals(saveException, exception);

        verify(s3StorageService).delete("image-key.png");
    }

    @Test
    void uploadShouldPreserveOriginalExceptionWhenCleanupFails() {
        authenticateCurrentUser();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                new byte[]{1, 2, 3}
        );

        RuntimeException saveException
                = new RuntimeException("Database error");

        RuntimeException cleanupException
                = new RuntimeException("S3 cleanup error");

        when(s3StorageService.upload(file))
                .thenReturn("image-key.png");

        when(storedImageRepository.save(any(StoredImage.class)))
                .thenThrow(saveException);

        org.mockito.Mockito.doThrow(cleanupException)
                .when(s3StorageService)
                .delete("image-key.png");

        RuntimeException exception = assertThrows(
                RuntimeException.class,
                () -> storedImageService.upload(file)
        );

        assertEquals(saveException, exception);
        assertEquals(1, exception.getSuppressed().length);
        assertEquals(cleanupException, exception.getSuppressed()[0]);
    }

    @Test
    void getByKeyShouldReturnStoredImage() {
        StoredImage storedImage = new StoredImage(
                "image-key.png",
                currentUser,
                "image/png",
                100L
        );

        when(storedImageRepository.findByStorageKey("image-key.png"))
                .thenReturn(Optional.of(storedImage));

        StoredImage result = storedImageService.getByKey("image-key.png");

        assertEquals(storedImage, result);

        verify(storedImageRepository)
                .findByStorageKey("image-key.png");
    }

    @Test
    void getByKeyShouldThrowNotFoundWhenImageDoesNotExist() {
        when(storedImageRepository.findByStorageKey("missing.png"))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> storedImageService.getByKey("missing.png")
        );

        assertEquals(404, exception.getStatusCode().value());
    }

    @Test
    void getOwnedByCurrentUserShouldReturnOwnedImage() {
        authenticateCurrentUser();

        StoredImage storedImage = new StoredImage(
                "image-key.png",
                currentUser,
                "image/png",
                100L
        );

        when(storedImageRepository.findByStorageKeyAndOwnerId(
                "image-key.png",
                1L
        )).thenReturn(Optional.of(storedImage));

        StoredImage result
                = storedImageService.getOwnedByCurrentUser("image-key.png");

        assertEquals(storedImage, result);

        verify(storedImageRepository)
                .findByStorageKeyAndOwnerId("image-key.png", 1L);
    }

    @Test
    void getOwnedByCurrentUserShouldRejectImageOfAnotherUser() {
        authenticateCurrentUser();

        when(storedImageRepository.findByStorageKeyAndOwnerId(
                eq("image-key.png"),
                eq(1L)
        )).thenReturn(Optional.empty());

        assertThrows(
                AccessDeniedException.class,
                () -> storedImageService.getOwnedByCurrentUser(
                        "image-key.png"
                )
        );
    }

    @Test
    void uploadShouldRejectUnauthenticatedUser() {
        SecurityContextHolder.clearContext();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                new byte[]{1, 2, 3}
        );

        assertThrows(
                AccessDeniedException.class,
                () -> storedImageService.upload(file)
        );

        verify(s3StorageService, never()).upload(any());
    }

    @Test
    void deleteShouldRemoveUnusedImage() {
        authenticateCurrentUser();

        StoredImage storedImage = new StoredImage(
                "image-key.png",
                currentUser,
                "image/png",
                100L
        );

        when(storedImageRepository.findByStorageKeyAndOwnerId(
                "image-key.png",
                1L
        )).thenReturn(Optional.of(storedImage));

        when(artRepository.existsByImage("image-key.png"))
                .thenReturn(false);

        when(userRepository.existsByAvatarUrl("image-key.png"))
                .thenReturn(false);

        storedImageService.delete("image-key.png");

        verify(s3StorageService).delete("image-key.png");
        verify(storedImageRepository).delete(storedImage);
    }

    @Test
    void deleteShouldRejectImageUsedByArt() {
        authenticateCurrentUser();

        StoredImage storedImage = new StoredImage(
                "image-key.png",
                currentUser,
                "image/png",
                100L
        );

        when(storedImageRepository.findByStorageKeyAndOwnerId(
                "image-key.png",
                1L
        )).thenReturn(Optional.of(storedImage));

        when(artRepository.existsByImage("image-key.png"))
                .thenReturn(true);

        when(userRepository.existsByAvatarUrl("image-key.png"))
                .thenReturn(false);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> storedImageService.delete("image-key.png")
        );

        assertEquals(409, exception.getStatusCode().value());

        verify(s3StorageService, never()).delete(any());
        verify(storedImageRepository, never()).delete(any(StoredImage.class));
    }

    @Test
    void deleteShouldRejectImageUsedAsAvatar() {
        authenticateCurrentUser();

        StoredImage storedImage = new StoredImage(
                "image-key.png",
                currentUser,
                "image/png",
                100L
        );

        when(storedImageRepository.findByStorageKeyAndOwnerId(
                "image-key.png",
                1L
        )).thenReturn(Optional.of(storedImage));

        when(artRepository.existsByImage("image-key.png"))
                .thenReturn(false);

        when(userRepository.existsByAvatarUrl("image-key.png"))
                .thenReturn(true);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> storedImageService.delete("image-key.png")
        );

        assertEquals(409, exception.getStatusCode().value());

        verify(s3StorageService, never()).delete(any());
        verify(storedImageRepository, never()).delete(any(StoredImage.class));
    }

    @Test
    void deleteShouldRejectImageOwnedByAnotherUser() {
        authenticateCurrentUser();

        when(storedImageRepository.findByStorageKeyAndOwnerId(
                "image-key.png",
                1L
        )).thenReturn(Optional.empty());

        assertThrows(
                AccessDeniedException.class,
                () -> storedImageService.delete("image-key.png")
        );

        verify(s3StorageService, never()).delete(any());
        verify(storedImageRepository, never()).delete(any(StoredImage.class));
    }
}
