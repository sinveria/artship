package com.example.artship.features.collection.service;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.art.model.ArtStatus;
import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.collection.model.Collection;
import com.example.artship.entities.collection.model.CollectionArt;
import com.example.artship.entities.collection.repository.CollectionArtRepository;
import com.example.artship.entities.collection.repository.CollectionRepository;
import com.example.artship.features.collection.dto.CollectionArtDto;
import com.example.artship.features.collection.mapper.CollectionArtMapper;
import com.example.artship.features.permission.service.PermissionService;

@ExtendWith(MockitoExtension.class)
class CollectionArtServiceTest {

    @Mock
    private CollectionArtRepository collectionArtRepository;

    @Mock
    private CollectionRepository collectionRepository;

    @Mock
    private ArtRepository artRepository;

    @Mock
    private CollectionArtMapper collectionArtMapper;

    @Mock
    private PermissionService permissionService;

    @InjectMocks
    private CollectionArtService collectionArtService;

    private Collection collection;
    private Art art;
    private CollectionArt collectionArt;
    private CollectionArtDto collectionArtDto;

    @BeforeEach
    void setUp() {
        collection = mock(Collection.class);
        art = mock(Art.class);
        collectionArt = mock(CollectionArt.class);

        collectionArtDto = new CollectionArtDto();
        collectionArtDto.setCollectionId(1L);
        collectionArtDto.setArtId(1L);
    }

    private void prepareCollection(Long collectionId) {
        when(collectionRepository.findById(collectionId))
                .thenReturn(Optional.of(collection));
    }

    private void prepareArt(Long artId) {
        when(artRepository.findById(artId))
                .thenReturn(Optional.of(art));
    }

    // ---------------------------------------------------------
    // ADD ART
    // ---------------------------------------------------------
    @Test
    void addArtToCollectionShouldSaveAndReturnDto() {
        prepareCollection(1L);
        prepareArt(1L);

        when(art.getStatus()).thenReturn(ArtStatus.ACTIVE);
        when(collection.getCoverImageUrl()).thenReturn(null);
        when(art.getImageUrl()).thenReturn("image.jpg");

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 1L
        )).thenReturn(false);

        when(collectionArtRepository.save(any(CollectionArt.class)))
                .thenReturn(collectionArt);

        when(collectionArtMapper.toDto(collectionArt))
                .thenReturn(collectionArtDto);

        CollectionArtDto result
                = collectionArtService.addArtToCollection(1L, 1L);

        assertNotNull(result);
        assertEquals(1L, result.getCollectionId());
        assertEquals(1L, result.getArtId());

        verify(permissionService).checkCollectionOwnership(collection);
        verify(permissionService).checkArtViewAccess(art);
        verify(collectionArtRepository).save(any(CollectionArt.class));
        verify(collectionRepository).save(collection);
    }

    @Test
    void addArtToCollectionShouldThrowWhenCollectionNotFound() {
        when(collectionRepository.findById(999L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.addArtToCollection(999L, 1L)
        );

        verify(collectionArtRepository, never())
                .save(any(CollectionArt.class));
    }

    @Test
    void addArtToCollectionShouldThrowWhenArtNotFound() {
        prepareCollection(1L);

        when(artRepository.findById(999L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.addArtToCollection(1L, 999L)
        );

        verify(permissionService).checkCollectionOwnership(collection);
        verify(collectionArtRepository, never())
                .save(any(CollectionArt.class));
    }

    @Test
    void addArtToCollectionShouldRejectPrivateArt() {
        prepareCollection(1L);
        prepareArt(1L);

        doThrow(new AccessDeniedException("Private art"))
                .when(permissionService)
                .checkArtViewAccess(art);

        assertThrows(
                AccessDeniedException.class,
                () -> collectionArtService.addArtToCollection(1L, 1L)
        );

        verify(permissionService).checkCollectionOwnership(collection);
        verify(permissionService).checkArtViewAccess(art);

        verify(collectionArtRepository, never())
                .save(any(CollectionArt.class));
    }

    @Test
    void addArtToCollectionShouldRejectInactiveArt() {
        prepareCollection(1L);
        prepareArt(1L);

        when(art.getStatus()).thenReturn(ArtStatus.HIDDEN);

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.addArtToCollection(1L, 1L)
        );

        verify(permissionService).checkCollectionOwnership(collection);
        verify(permissionService).checkArtViewAccess(art);

        verify(collectionArtRepository, never())
                .save(any(CollectionArt.class));
    }

    @Test
    void addArtToCollectionShouldRejectDuplicateArt() {
        prepareCollection(1L);
        prepareArt(1L);

        when(art.getStatus()).thenReturn(ArtStatus.ACTIVE);

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 1L
        )).thenReturn(true);

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.addArtToCollection(1L, 1L)
        );

        verify(permissionService).checkCollectionOwnership(collection);
        verify(permissionService).checkArtViewAccess(art);

        verify(collectionArtRepository, never())
                .save(any(CollectionArt.class));
    }

    // ---------------------------------------------------------
    // REMOVE ART
    // ---------------------------------------------------------
    @Test
    void removeArtFromCollectionShouldDeleteArtAndUpdateCover() {
        prepareCollection(1L);

        when(collectionArtRepository.existsByCollectionIdAndArtId(1L, 1L))
                .thenReturn(true);

        when(collection.getCoverImageUrl()).thenReturn("old-cover.jpg");

        when(collectionArtRepository.findByCollectionId(1L))
                .thenReturn(Collections.emptyList());

        collectionArtService.removeArtFromCollection(1L, 1L);

        verify(permissionService).checkCollectionOwnership(collection);

        verify(collectionArtRepository)
                .deleteByCollectionIdAndArtId(1L, 1L);

        verify(collection).setCoverImageUrl(null);
        verify(collectionRepository).save(collection);
    }

    @Test
    void removeArtFromCollectionShouldDoNothingWhenArtMissing() {
        prepareCollection(1L);

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 999L
        )).thenReturn(false);

        collectionArtService.removeArtFromCollection(1L, 999L);

        verify(permissionService).checkCollectionOwnership(collection);

        verify(collectionArtRepository, never())
                .deleteByCollectionIdAndArtId(anyLong(), anyLong());

        verify(collectionRepository, never())
                .save(any(Collection.class));
    }

    // ---------------------------------------------------------
    // REMOVE ALL ARTS
    // ---------------------------------------------------------
    @Test
    void removeAllArtsFromCollectionShouldDeleteAllArts() {
        prepareCollection(1L);

        when(collectionArtRepository.countByCollectionId(1L))
                .thenReturn(3L);

        collectionArtService.removeAllArtsFromCollection(1L);

        verify(permissionService).checkCollectionOwnership(collection);

        verify(collectionArtRepository)
                .deleteByCollectionId(1L);

        verify(collection).setCoverImageUrl(null);
        verify(collectionRepository).save(collection);
    }

    @Test
    void removeAllArtsFromCollectionShouldThrowWhenCollectionMissing() {
        when(collectionRepository.findById(999L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.removeAllArtsFromCollection(999L)
        );

        verify(collectionArtRepository, never())
                .deleteByCollectionId(anyLong());
    }

    // ---------------------------------------------------------
    // GET ARTS BY COLLECTION
    // ---------------------------------------------------------
    @Test
    void getArtsByCollectionIdShouldReturnEmptyPage() {
        prepareCollection(1L);

        Page<CollectionArt> page = new PageImpl<>(
                Collections.emptyList(),
                PageRequest.of(0, 10),
                0
        );

        when(collectionArtRepository.findVisibleArtsByCollectionId(
                eq(1L),
                eq(ArtStatus.ACTIVE),
                eq(null),
                any()
        )).thenReturn(page);

        Page<?> result = collectionArtService.getArtsByCollectionId(
                1L,
                PageRequest.of(0, 10)
        );

        assertNotNull(result);
        assertTrue(result.isEmpty());
        assertEquals(0, result.getTotalElements());

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    @Test
    void getArtsByCollectionIdShouldRejectPrivateCollectionForUnauthorizedUser() {
        prepareCollection(1L);

        doThrow(new AccessDeniedException("Private collection"))
                .when(permissionService)
                .checkCollectionViewAccess(collection);

        assertThrows(
                AccessDeniedException.class,
                () -> collectionArtService.getArtsByCollectionId(
                        1L,
                        PageRequest.of(0, 10)
                )
        );

        verify(collectionArtRepository, never())
                .findVisibleArtsByCollectionId(
                        eq(1L),
                        eq(ArtStatus.ACTIVE),
                        any(),
                        any()
                );
    }

    // ---------------------------------------------------------
    // GET COLLECTIONS BY ART
    // ---------------------------------------------------------
    @Test
    void getCollectionsByArtIdShouldReturnPage() {
        prepareArt(1L);

        Page<CollectionArt> page = new PageImpl<>(
                Collections.emptyList(),
                PageRequest.of(0, 10),
                0
        );

        when(collectionArtRepository.findByArtId(eq(1L), any()))
                .thenReturn(page);

        Page<CollectionArtDto> result
                = collectionArtService.getCollectionsByArtId(
                        1L,
                        PageRequest.of(0, 10)
                );

        assertNotNull(result);
        assertTrue(result.isEmpty());

        verify(permissionService).checkArtViewAccess(art);
    }

    @Test
    void getCollectionsByArtIdShouldThrowWhenArtMissing() {
        when(artRepository.findById(1L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.getCollectionsByArtId(
                        1L,
                        PageRequest.of(0, 10)
                )
        );
    }

    // ---------------------------------------------------------
    // GET COLLECTION ART DTOs
    // ---------------------------------------------------------
    @Test
    void getCollectionArtDtosByCollectionIdShouldReturnPage() {
        prepareCollection(1L);

        Page<CollectionArt> page = new PageImpl<>(
                Collections.emptyList(),
                PageRequest.of(0, 10),
                0
        );

        when(collectionArtRepository.findByCollectionId(eq(1L), any()))
                .thenReturn(page);

        Page<CollectionArtDto> result
                = collectionArtService.getCollectionArtDtosByCollectionId(
                        1L,
                        PageRequest.of(0, 10)
                );

        assertNotNull(result);
        assertTrue(result.isEmpty());

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    @Test
    void getAllArtsByCollectionIdShouldReturnEmptyList() {
        prepareCollection(1L);

        when(collectionArtRepository.findByCollectionId(1L))
                .thenReturn(Collections.emptyList());

        List<?> result
                = collectionArtService.getAllArtsByCollectionId(1L);

        assertNotNull(result);
        assertTrue(result.isEmpty());

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    @Test
    void getCollectionsByArtIdShouldReturnList() {
        prepareArt(1L);

        when(collectionArtRepository.findByArtId(1L))
                .thenReturn(Collections.emptyList());

        List<CollectionArtDto> result
                = collectionArtService.getCollectionsByArtId(1L);

        assertNotNull(result);
        assertTrue(result.isEmpty());

        verify(permissionService).checkArtViewAccess(art);
    }

    @Test
    void getCollectionArtDtosByCollectionIdShouldReturnList() {
        prepareCollection(1L);

        when(collectionArtRepository.findByCollectionId(1L))
                .thenReturn(List.of(collectionArt));

        when(collectionArtMapper.toDtos(List.of(collectionArt)))
                .thenReturn(List.of(collectionArtDto));

        List<CollectionArtDto> result
                = collectionArtService.getCollectionArtDtosByCollectionId(1L);

        assertEquals(1, result.size());
        assertEquals(1L, result.get(0).getCollectionId());

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    // ---------------------------------------------------------
    // COUNT / EXISTS
    // ---------------------------------------------------------
    @Test
    void getArtCountByCollectionIdShouldReturnCount() {
        prepareCollection(1L);

        when(collectionArtRepository.countByCollectionIdAndArtStatus(
                1L,
                ArtStatus.ACTIVE
        )).thenReturn(5L);

        Long result
                = collectionArtService.getArtCountByCollectionId(1L);

        assertEquals(5L, result);

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    @Test
    void existsByCollectionIdAndArtIdShouldReturnTrue() {
        prepareCollection(1L);

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 1L
        )).thenReturn(true);

        assertTrue(
                collectionArtService.existsByCollectionIdAndArtId(1L, 1L)
        );

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    @Test
    void existsByCollectionIdAndArtIdShouldReturnFalse() {
        prepareCollection(1L);

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 2L
        )).thenReturn(false);

        assertFalse(
                collectionArtService.existsByCollectionIdAndArtId(1L, 2L)
        );

        verify(permissionService).checkCollectionViewAccess(collection);
    }

    // ---------------------------------------------------------
    // COPY ART
    // ---------------------------------------------------------
    @Test
    void copyArtToCollectionShouldDelegateToAddArt() {
        prepareCollection(1L);
        prepareArt(1L);

        when(art.getStatus()).thenReturn(ArtStatus.ACTIVE);

        when(collection.getCoverImageUrl())
                .thenReturn("existing-cover.jpg");

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 1L
        )).thenReturn(false);

        when(collectionArtRepository.save(any(CollectionArt.class)))
                .thenReturn(collectionArt);

        when(collectionArtMapper.toDto(collectionArt))
                .thenReturn(collectionArtDto);

        CollectionArtDto result
                = collectionArtService.copyArtToCollection(1L, 1L);

        assertNotNull(result);

        verify(permissionService).checkCollectionOwnership(collection);
        verify(permissionService).checkArtViewAccess(art);

        verify(collectionArtRepository)
                .save(any(CollectionArt.class));
    }

    // ---------------------------------------------------------
    // MOVE ART
    // ---------------------------------------------------------
    @Test
    void moveArtBetweenCollectionsShouldRejectSameCollection() {
        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.moveArtBetweenCollections(
                        1L,
                        1L,
                        1L
                )
        );

        verify(collectionArtRepository, never())
                .deleteByCollectionIdAndArtId(anyLong(), anyLong());
    }

    @Test
    void moveArtBetweenCollectionsShouldRejectMissingSourceArt() {
        prepareCollection(1L);
        prepareCollection(2L);
        prepareArt(1L);

        when(collectionArtRepository.existsByCollectionIdAndArtId(
                1L, 1L
        )).thenReturn(false);

        assertThrows(
                IllegalArgumentException.class,
                () -> collectionArtService.moveArtBetweenCollections(
                        1L,
                        1L,
                        2L
                )
        );

        verify(permissionService, org.mockito.Mockito.times(2))
                .checkCollectionOwnership(collection);
        verify(permissionService).checkArtViewAccess(art);

        verify(collectionArtRepository, never())
                .deleteByCollectionIdAndArtId(anyLong(), anyLong());
    }
}
