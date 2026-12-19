package com.example.artship.features.art.service;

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

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.collection.repository.CollectionArtRepository;
import com.example.artship.entities.comment.repository.CommentRepository;
import com.example.artship.entities.like.repository.LikeRepository;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.permission.service.PermissionService;
import com.example.artship.features.storage.service.StoredImageService;

@ExtendWith(MockitoExtension.class)
class ArtSearchServiceTest {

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

    private ArtService artService;

    @BeforeEach
    void setUp() {
        artService = new ArtService(
                artRepository,
                userRepository,
                permissionService,
                storedImageService,
                likeRepository,
                commentRepository,
                collectionArtRepository
        );
    }

    @Test
    void getArtsByTagShouldReturnOnlyPublicArts() {
        Long tagId = 1L;
        PageRequest pageable = PageRequest.of(0, 20);

        Art publicArt = new Art(
                "Public artwork",
                "image.png",
                null
        );

        Page<Art> expectedPage = new PageImpl<>(
                List.of(publicArt),
                pageable,
                1
        );

        when(artRepository.findByTagsIdAndIsPublicFlagTrue(
                tagId,
                pageable
        )).thenReturn(expectedPage);

        Page<Art> result = artService.getArtsByTag(tagId, pageable);

        assertEquals(1, result.getTotalElements());
        assertEquals(
                "Public artwork",
                result.getContent().get(0).getTitle()
        );

        verify(artRepository).findByTagsIdAndIsPublicFlagTrue(
                tagId,
                pageable
        );
    }

    @Test
    void searchByTitleShouldRejectBlankQuery() {
        PageRequest pageable = PageRequest.of(0, 20);

        assertThrows(
                IllegalArgumentException.class,
                () -> artService.searchByTitle("   ", pageable)
        );
    }

    @Test
    void searchByTitleShouldTrimQuery() {
        PageRequest pageable = PageRequest.of(0, 20);

        when(artRepository
                .findByTitleContainingIgnoreCaseAndIsPublicFlagTrue(
                        "portrait",
                        pageable
                ))
                .thenReturn(Page.empty(pageable));

        artService.searchByTitle("  portrait  ", pageable);

        verify(artRepository)
                .findByTitleContainingIgnoreCaseAndIsPublicFlagTrue(
                        "portrait",
                        pageable
                );
    }
}
