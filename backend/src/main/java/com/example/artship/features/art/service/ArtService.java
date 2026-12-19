package com.example.artship.features.art.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.art.model.ArtStatus;
import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.collection.repository.CollectionArtRepository;
import com.example.artship.entities.comment.repository.CommentRepository;
import com.example.artship.entities.like.repository.LikeRepository;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.art.dto.ArtDto;
import com.example.artship.features.permission.service.PermissionService;
import com.example.artship.features.storage.service.StoredImageService;

@Service
@Transactional(readOnly = true)
public class ArtService {

    private final ArtRepository artRepository;
    private final UserRepository userRepository;
    private final PermissionService permissionService;
    private final StoredImageService storedImageService;
    private final LikeRepository likeRepository;
    private final CommentRepository commentRepository;
    private final CollectionArtRepository collectionArtRepository;

    public ArtService(
            ArtRepository artRepository,
            UserRepository userRepository,
            PermissionService permissionService,
            StoredImageService storedImageService,
            LikeRepository likeRepository,
            CommentRepository commentRepository,
            CollectionArtRepository collectionArtRepository
    ) {
        this.artRepository = artRepository;
        this.userRepository = userRepository;
        this.permissionService = permissionService;
        this.storedImageService = storedImageService;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.collectionArtRepository = collectionArtRepository;
    }

    public Art getArtById(Long id) {
        return artRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Art with ID " + id + " not found"
                ));
    }

    public Art getArtByIdForViewing(Long id) {
        Art art = artRepository.findWithAuthorById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Art with ID " + id + " not found"
                ));
        permissionService.checkArtViewAccess(art);
        return art;
    }

    public Page<Art> getAllArts(Pageable pageable) {
        return artRepository.findAll(pageable);
    }

    public Page<Art> getPublicArts(Pageable pageable) {
        return artRepository.findByIsPublicFlagTrue(pageable);
    }

    public Page<Art> getArtsByAuthor(Long authorId, Pageable pageable) {
        User author = getUserById(authorId);
        return artRepository.findByAuthor(author, pageable);
    }

    public Page<Art> getPublicArtsByAuthor(Long authorId, Pageable pageable) {
        User author = getUserById(authorId);
        return artRepository.findByAuthorAndIsPublicFlagTrue(author, pageable);
    }

    /**
     * Владелец профиля видит все свои работы. Для остальных пользователей
     * возвращаются только публичные работы.
     */
    public Page<Art> getArtsByAuthorForCurrentUser(
            Long authorId,
            Pageable pageable
    ) {
        User author = getUserById(authorId);
        User currentUser = permissionService.getCurrentUserOrNull();

        if (currentUser != null
                && currentUser.getId() != null
                && currentUser.getId().equals(author.getId())) {
            return artRepository.findByAuthor(author, pageable);
        }

        return artRepository.findByAuthorAndIsPublicFlagTrue(author, pageable);
    }

    public Page<Art> searchByTitle(String title, Pageable pageable) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Search title must not be blank");
        }

        return artRepository.findByTitleContainingIgnoreCaseAndIsPublicFlagTrue(
                title.trim(),
                pageable
        );
    }

    public Page<Art> getArtsByStatus(ArtStatus status, Pageable pageable) {
        return artRepository.findByStatus(status, pageable);
    }

    public Page<Art> getPublicArtsByStatus(ArtStatus status, Pageable pageable) {
        return artRepository.findByStatusAndIsPublicFlagTrue(status, pageable);
    }

    public Page<Art> getArtsByTag(Long tagId, Pageable pageable) {
        return artRepository.findByTagsIdAndIsPublicFlagTrue(tagId, pageable);
    }

    public Page<Art> getArtsByTagName(String tagName, Pageable pageable) {
        return artRepository.findByTagNameAndIsPublicFlagTrue(tagName, pageable);
    }

    public long countByStatus(ArtStatus status) {
        return artRepository.countByStatus(status);
    }

    @Transactional
    public Art createArt(ArtDto artDto) {
        if (artDto == null) {
            throw new IllegalArgumentException("Art data must not be null");
        }

        Authentication authentication
                = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            throw new AccessDeniedException(
                    "Authentication is required to create art"
            );
        }

        User author = userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new AccessDeniedException(
                        "Authenticated user was not found"
                ));

        Art art = new Art();
        art.setTitle(artDto.getTitle());
        art.setDescription(artDto.getDescription());
        art.setImageUrl(validateImageOwnership(artDto.getImage()));
        art.setProjectDataUrl(artDto.getProjectDataUrl());
        art.setIsPublicFlag(artDto.isPublicFlag());
        art.setStatus(
                artDto.getStatus() != null
                ? artDto.getStatus()
                : ArtStatus.ACTIVE
        );
        art.setAuthor(author);

        return artRepository.save(art);
    }

    @Transactional
    public Art updateArt(Long id, ArtDto artDto) {
        if (artDto == null) {
            throw new IllegalArgumentException("Art data must not be null");
        }

        Art existingArt = getArtById(id);
        permissionService.checkArtOwnership(existingArt);

        if (artDto.getTitle() != null) {
            existingArt.setTitle(artDto.getTitle());
        }
        if (artDto.getDescription() != null) {
            existingArt.setDescription(artDto.getDescription());
        }
        if (artDto.getImage() != null) {
            existingArt.setImageUrl(validateImageOwnership(artDto.getImage()));
        }
        if (artDto.getProjectDataUrl() != null) {
            existingArt.setProjectDataUrl(artDto.getProjectDataUrl());
        }

        existingArt.setIsPublicFlag(artDto.isPublicFlag());

        if (artDto.getStatus() != null) {
            existingArt.setStatus(artDto.getStatus());
        }

        return artRepository.save(existingArt);
    }

    @Transactional
    public void deleteArt(Long id) {
        Art art = getArtById(id);
        permissionService.checkArtOwnership(art);

        // Remove dependent rows before deleting the art. The database uses
        // restrictive foreign keys for these relationships.
        likeRepository.deleteByArtId(id);
        commentRepository.detachParentCommentsByArtId(id);
        commentRepository.deleteAllByArtId(id);
        collectionArtRepository.deleteByArtId(id);
        artRepository.deleteTagLinksByArtId(id);

        artRepository.delete(art);
    }

    private String validateImageOwnership(String imageKey) {
        if (imageKey == null || imageKey.isBlank()) {
            return imageKey;
        }

        return storedImageService
                .getOwnedByCurrentUser(imageKey)
                .getStorageKey();
    }

    private User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User with ID " + id + " not found"
                ));
    }
}
