package com.example.artship.features.user.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.collection.repository.CollectionArtRepository;
import com.example.artship.entities.collection.repository.CollectionRepository;
import com.example.artship.entities.comment.repository.CommentRepository;
import com.example.artship.entities.commentlike.repository.CommentLikesRepository;
import com.example.artship.entities.follow.repository.FollowRepository;
import com.example.artship.entities.like.repository.LikeRepository;
import com.example.artship.entities.storage.model.StoredImage;
import com.example.artship.entities.storage.repository.StoredImageRepository;
import com.example.artship.entities.usertagpreference.repository.UserTagPreferenceRepository;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.auth.repository.RefreshTokenRepository;
import com.example.artship.features.auth.repository.VerificationTokenRepository;
import com.example.artship.features.sociallink.repository.SocialLinkRepository;
import com.example.artship.features.storage.service.S3StorageService;

@Service
public class AccountDeletionService {

    private final UserRepository userRepository;
    private final ArtRepository artRepository;
    private final CollectionRepository collectionRepository;
    private final CollectionArtRepository collectionArtRepository;
    private final CommentRepository commentRepository;
    private final CommentLikesRepository commentLikesRepository;
    private final LikeRepository likeRepository;
    private final FollowRepository followRepository;
    private final SocialLinkRepository socialLinkRepository;
    private final UserTagPreferenceRepository preferenceRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final VerificationTokenRepository verificationTokenRepository;
    private final StoredImageRepository storedImageRepository;
    private final S3StorageService storageService;

    public AccountDeletionService(
            UserRepository userRepository,
            ArtRepository artRepository,
            CollectionRepository collectionRepository,
            CollectionArtRepository collectionArtRepository,
            CommentRepository commentRepository,
            CommentLikesRepository commentLikesRepository,
            LikeRepository likeRepository,
            FollowRepository followRepository,
            SocialLinkRepository socialLinkRepository,
            UserTagPreferenceRepository preferenceRepository,
            RefreshTokenRepository refreshTokenRepository,
            VerificationTokenRepository verificationTokenRepository,
            StoredImageRepository storedImageRepository,
            S3StorageService storageService
    ) {
        this.userRepository = userRepository;
        this.artRepository = artRepository;
        this.collectionRepository = collectionRepository;
        this.collectionArtRepository = collectionArtRepository;
        this.commentRepository = commentRepository;
        this.commentLikesRepository = commentLikesRepository;
        this.likeRepository = likeRepository;
        this.followRepository = followRepository;
        this.socialLinkRepository = socialLinkRepository;
        this.preferenceRepository = preferenceRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.storedImageRepository = storedImageRepository;
        this.storageService = storageService;
    }

    @Transactional
    public void deleteAccount(Long userId) {
        if (!userRepository.existsById(userId)) {
            return;
        }

        // Capture owned object keys before removing their metadata.
        List<StoredImage> ownedImages = storedImageRepository.findAllByOwnerId(userId);

        // Remove likes both created by the user and received by their own arts.
        commentLikesRepository.deleteByUserId(userId);
        commentLikesRepository.deleteAllForCommentsOwnedByUser(userId);
        likeRepository.deleteByUserId(userId);
        likeRepository.deleteAllByArtAuthorId(userId);

        // A reply by another user may point to a comment being deleted.
        commentRepository.detachRepliesToCommentsOwnedByUser(userId);
        commentRepository.deleteAllByUserOrArtAuthorId(userId);

        // Remove saved-art links from other users' collections before deleting arts.
        collectionArtRepository.deleteAllByArtAuthorId(userId);
        collectionRepository.deleteByUserId(userId);

        // Remove follow edges in both directions and user-owned profile data.
        followRepository.deleteAllByFollowerId(userId);
        followRepository.deleteAllByFollowingId(userId);
        socialLinkRepository.deleteAllByUserId(userId);
        preferenceRepository.deleteAllByUserId(userId);

        // Remove tag join rows explicitly; tags themselves are shared globally.
        artRepository.deleteTagLinksByAuthorId(userId);
        artRepository.deleteByAuthorId(userId);

        // Revoke all sessions and outstanding email verification/reset tokens.
        refreshTokenRepository.deleteByUserId(userId);
        verificationTokenRepository.deleteAllByUser_Id(userId);

        // Remove S3 objects and their ownership records.
        for (StoredImage image : ownedImages) {
            storageService.delete(image.getStorageKey());
        }
        storedImageRepository.deleteAll(ownedImages);

        userRepository.deleteById(userId);
    }
}
