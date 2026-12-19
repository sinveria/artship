package com.example.artship.features.art.service;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.art.model.ArtStatus;
import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.collection.repository.CollectionArtRepository;
import com.example.artship.entities.comment.repository.CommentRepository;
import com.example.artship.entities.like.repository.LikeRepository;
import com.example.artship.entities.storage.model.StoredImage;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.art.dto.ArtDto;
import com.example.artship.features.permission.service.PermissionService;
import com.example.artship.features.storage.service.StoredImageService;
import com.example.artship.features.user.dto.UserDto;

@ExtendWith(MockitoExtension.class)
class ArtServiceTest {

    @Mock
    private ArtRepository artRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PermissionService permissionService;

    @Mock
    private StoredImageService storedImageService;

    @Mock
    private LikeRepository likeRepository;

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private CollectionArtRepository collectionArtRepository;

    @InjectMocks
    private ArtService artService;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void getArtByIdShouldReturnArt() {
        User author = new User();
        Art art = new Art("Test Art", "image.png", author);

        when(artRepository.findById(1L))
                .thenReturn(Optional.of(art));

        Art result = artService.getArtById(1L);

        assertNotNull(result);
        assertEquals("Test Art", result.getTitle());

        verify(artRepository).findById(1L);
    }

    @Test
    void getArtByIdShouldThrowExceptionWhenNotFound() {
        when(artRepository.findById(1L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> artService.getArtById(1L)
        );
    }

    @Test
    void getPublicArtsShouldReturnPage() {
        User author = new User();
        Art art = new Art("Public Art", "image.png", author);

        Page<Art> expectedPage = new PageImpl<>(List.of(art));
        PageRequest pageable = PageRequest.of(0, 20);

        when(artRepository.findByIsPublicFlagTrue(pageable))
                .thenReturn(expectedPage);

        Page<Art> result = artService.getPublicArts(pageable);

        assertEquals(1, result.getTotalElements());
        assertEquals("Public Art", result.getContent().get(0).getTitle());
    }

    @Test
    void getArtsByAuthorShouldReturnPage() {
        User author = new User();

        when(userRepository.findById(1L))
                .thenReturn(Optional.of(author));

        Page<Art> expectedPage = new PageImpl<>(
                List.of(new Art("Author Art", "image.png", author))
        );

        PageRequest pageable = PageRequest.of(0, 20);

        when(artRepository.findByAuthor(author, pageable))
                .thenReturn(expectedPage);

        Page<Art> result = artService.getArtsByAuthor(1L, pageable);

        assertEquals(1, result.getTotalElements());
        verify(userRepository).findById(1L);
    }

    @Test
    void getArtsByAuthorShouldThrowExceptionWhenAuthorNotFound() {
        when(userRepository.findById(1L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> artService.getArtsByAuthor(
                        1L,
                        PageRequest.of(0, 20)
                )
        );
    }

    @Test
    void createArtShouldUseAuthenticatedUserAsAuthor() {
        User authenticatedUser = new User();

        UserDto maliciousAuthorDto = new UserDto();
        maliciousAuthorDto.setId(999L);

        ArtDto artDto = new ArtDto();
        artDto.setTitle("New Art");
        artDto.setDescription("Description");
        artDto.setImage("image.png");
        artDto.setProjectDataUrl("project.json");
        artDto.setAuthor(maliciousAuthorDto);

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "current-user",
                        null,
                        List.of()
                )
        );

        when(userRepository.findByUsername("current-user"))
                .thenReturn(Optional.of(authenticatedUser));

        when(storedImageService.getOwnedByCurrentUser("image.png"))
                .thenReturn(new StoredImage(
                        "image.png",
                        authenticatedUser,
                        "image/png",
                        100L
                ));

        when(artRepository.save(any(Art.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Art result = artService.createArt(artDto);

        assertNotNull(result);
        assertEquals("New Art", result.getTitle());
        assertEquals("Description", result.getDescription());
        assertEquals("image.png", result.getImageUrl());
        assertEquals(authenticatedUser, result.getAuthor());
        assertEquals(ArtStatus.ACTIVE, result.getStatus());

        verify(userRepository).findByUsername("current-user");
        verify(userRepository, never()).findById(999L);
        verify(storedImageService).getOwnedByCurrentUser("image.png");
        verify(artRepository).save(any(Art.class));
    }

    @Test
    void createArtShouldWorkWhenAuthorIsNotProvidedInDto() {
        User authenticatedUser = new User();

        ArtDto artDto = new ArtDto();
        artDto.setTitle("New Art");
        artDto.setDescription("Description");

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "current-user",
                        null,
                        List.of()
                )
        );

        when(userRepository.findByUsername("current-user"))
                .thenReturn(Optional.of(authenticatedUser));

        when(artRepository.save(any(Art.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Art result = artService.createArt(artDto);

        assertNotNull(result);
        assertEquals(authenticatedUser, result.getAuthor());

        verify(storedImageService, never())
                .getOwnedByCurrentUser(any());

        verify(artRepository).save(any(Art.class));
    }

    @Test
    void createArtShouldRejectImageOwnedByAnotherUser() {
        User authenticatedUser = new User();

        ArtDto artDto = new ArtDto();
        artDto.setTitle("New Art");
        artDto.setImage("foreign-image.png");

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "current-user",
                        null,
                        List.of()
                )
        );

        when(userRepository.findByUsername("current-user"))
                .thenReturn(Optional.of(authenticatedUser));

        when(storedImageService.getOwnedByCurrentUser("foreign-image.png"))
                .thenThrow(new AccessDeniedException(
                        "РќРµС‚ РїСЂР°РІ РґР»СЏ РґРѕСЃС‚СѓРїР° Рє СЌС‚РѕРјСѓ РёР·РѕР±СЂР°Р¶РµРЅРёСЋ"
                ));

        assertThrows(
                AccessDeniedException.class,
                () -> artService.createArt(artDto)
        );

        verify(artRepository, never()).save(any(Art.class));
    }

    @Test
    void createArtShouldThrowExceptionWhenUserIsNotAuthenticated() {
        ArtDto artDto = new ArtDto();
        artDto.setTitle("New Art");

        SecurityContextHolder.clearContext();

        assertThrows(
                AccessDeniedException.class,
                () -> artService.createArt(artDto)
        );

        verify(artRepository, never()).save(any(Art.class));
    }

    @Test
    void createArtShouldThrowExceptionWhenAuthenticatedUserNotFound() {
        ArtDto artDto = new ArtDto();
        artDto.setTitle("New Art");

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "unknown-user",
                        null,
                        List.of()
                )
        );

        when(userRepository.findByUsername("unknown-user"))
                .thenReturn(Optional.empty());

        assertThrows(
                AccessDeniedException.class,
                () -> artService.createArt(artDto)
        );

        verify(artRepository, never()).save(any(Art.class));
    }

    @Test
    void createArtShouldThrowExceptionWhenDtoIsNull() {
        assertThrows(
                IllegalArgumentException.class,
                () -> artService.createArt(null)
        );

        verify(artRepository, never()).save(any(Art.class));
    }

    @Test
    void updateArtShouldAcceptImageOwnedByCurrentUser() {
        User author = new User();
        Art existingArt = new Art("Old Art", "old-image.png", author);

        ArtDto artDto = new ArtDto();
        artDto.setTitle("Updated Art");
        artDto.setImage("new-image.png");

        when(artRepository.findById(1L))
                .thenReturn(Optional.of(existingArt));

        when(storedImageService.getOwnedByCurrentUser("new-image.png"))
                .thenReturn(new StoredImage(
                        "new-image.png",
                        author,
                        "image/png",
                        100L
                ));

        when(artRepository.save(any(Art.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Art result = artService.updateArt(1L, artDto);

        assertNotNull(result);
        assertEquals("new-image.png", result.getImageUrl());

        verify(permissionService).checkArtOwnership(existingArt);
        verify(storedImageService).getOwnedByCurrentUser("new-image.png");
        verify(artRepository).save(existingArt);
    }

    @Test
    void updateArtShouldRejectImageOwnedByAnotherUser() {
        User author = new User();
        Art existingArt = new Art("Old Art", "old-image.png", author);

        ArtDto artDto = new ArtDto();
        artDto.setImage("foreign-image.png");

        when(artRepository.findById(1L))
                .thenReturn(Optional.of(existingArt));

        when(storedImageService.getOwnedByCurrentUser("foreign-image.png"))
                .thenThrow(new AccessDeniedException(
                        "РќРµС‚ РїСЂР°РІ РґР»СЏ РґРѕСЃС‚СѓРїР° Рє СЌС‚РѕРјСѓ РёР·РѕР±СЂР°Р¶РµРЅРёСЋ"
                ));

        assertThrows(
                AccessDeniedException.class,
                () -> artService.updateArt(1L, artDto)
        );

        verify(permissionService).checkArtOwnership(existingArt);
        verify(storedImageService).getOwnedByCurrentUser("foreign-image.png");
        verify(artRepository, never()).save(any(Art.class));
    }

    @Test
    void deleteArtShouldDeleteExistingArt() {
        User author = new User();
        Art art = new Art("Art", "image.png", author);

        when(artRepository.findById(1L))
                .thenReturn(Optional.of(art));

        artService.deleteArt(1L);

        verify(permissionService).checkArtOwnership(art);
        verify(artRepository).delete(art);
    }

    @Test
    void countByStatusShouldReturnCount() {
        when(artRepository.countByStatus(ArtStatus.ACTIVE))
                .thenReturn(5L);

        long result = artService.countByStatus(ArtStatus.ACTIVE);

        assertEquals(5L, result);
    }
}

