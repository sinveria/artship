package com.example.artship.entities.storage.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.artship.entities.storage.model.StoredImage;

@Repository
public interface StoredImageRepository
        extends JpaRepository<StoredImage, Long> {

    Optional<StoredImage> findByStorageKey(String storageKey);

    Optional<StoredImage> findByStorageKeyAndOwnerId(
            String storageKey,
            Long ownerId
    );

    List<StoredImage> findAllByOwnerId(Long ownerId);

    boolean existsByStorageKey(String storageKey);
}
