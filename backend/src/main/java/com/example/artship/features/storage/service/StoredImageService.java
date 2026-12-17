package com.example.artship.features.storage.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.storage.model.StoredImage;
import com.example.artship.entities.storage.repository.StoredImageRepository;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

@Service
public class StoredImageService {

    private final StoredImageRepository storedImageRepository;
    private final UserRepository userRepository;
    private final ArtRepository artRepository;
    private final S3StorageService s3StorageService;

    public StoredImageService(
            StoredImageRepository storedImageRepository,
            UserRepository userRepository,
            ArtRepository artRepository,
            S3StorageService s3StorageService
    ) {
        this.storedImageRepository = storedImageRepository;
        this.userRepository = userRepository;
        this.artRepository = artRepository;
        this.s3StorageService = s3StorageService;
    }

    @Transactional
    public StoredImage upload(MultipartFile file) {
        User currentUser = getCurrentUser();

        String contentType = file != null ? file.getContentType() : null;
        long fileSize = file != null ? file.getSize() : 0;

        String storageKey = s3StorageService.upload(file);

        try {
            StoredImage storedImage = new StoredImage(
                    storageKey,
                    currentUser,
                    contentType,
                    fileSize
            );

            return storedImageRepository.save(storedImage);

        } catch (RuntimeException exception) {
            try {
                s3StorageService.delete(storageKey);
            } catch (RuntimeException cleanupException) {
                exception.addSuppressed(cleanupException);
            }

            throw exception;
        }
    }

    @Transactional(readOnly = true)
    public StoredImage getByKey(String storageKey) {
        return storedImageRepository.findByStorageKey(storageKey)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Изображение не найдено"
                ));
    }

    @Transactional(readOnly = true)
    public StoredImage getOwnedByCurrentUser(String storageKey) {
        User currentUser = getCurrentUser();

        return storedImageRepository
                .findByStorageKeyAndOwnerId(storageKey, currentUser.getId())
                .orElseThrow(() -> new AccessDeniedException(
                        "Нет прав для доступа к этому изображению"
                ));
    }

    @Transactional
    public void delete(String storageKey) {
        StoredImage storedImage = getOwnedByCurrentUser(storageKey);

        boolean usedByArt = artRepository.existsByImage(storageKey);

        boolean usedAsAvatar = userRepository.existsByAvatarUrl(storageKey);

        if (usedByArt || usedAsAvatar) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Нельзя удалить изображение, которое используется в профиле или работе"
            );
        }

        s3StorageService.delete(storageKey);

        storedImageRepository.delete(storedImage);
    }

    private User getCurrentUser() {
        Authentication authentication = SecurityContextHolder
                .getContext()
                .getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || "anonymousUser".equals(authentication.getName())) {
            throw new AccessDeniedException(
                    "Необходимо авторизоваться"
            );
        }

        return userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new AccessDeniedException(
                        "Авторизованный пользователь не найден"
                ));
    }
}
