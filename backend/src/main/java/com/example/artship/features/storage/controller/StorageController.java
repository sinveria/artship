package com.example.artship.features.storage.controller;

import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.artship.entities.storage.model.StoredImage;
import com.example.artship.features.storage.service.S3StorageService;
import com.example.artship.features.storage.service.StoredImageService;

import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

@RestController
@RequestMapping("/api/storage/images")
public class StorageController {

    private final StoredImageService storedImageService;
    private final S3StorageService s3StorageService;

    public StorageController(
            StoredImageService storedImageService,
            S3StorageService s3StorageService
    ) {
        this.storedImageService = storedImageService;
        this.s3StorageService = s3StorageService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> upload(
            @RequestParam("file") MultipartFile file
    ) {
        StoredImage storedImage = storedImageService.upload(file);

        return ResponseEntity.ok(Map.of(
                "id", storedImage.getId(),
                "key", storedImage.getStorageKey(),
                "contentType", storedImage.getContentType(),
                "size", storedImage.getFileSize(),
                "url", "/api/storage/images/" + storedImage.getStorageKey()
        ));
    }

    @GetMapping("/{key:.+}")
    public ResponseEntity<byte[]> getImage(
            @PathVariable String key
    ) {
        StoredImage storedImage = storedImageService.getByKey(key);

        ResponseBytes<GetObjectResponse> image
                = s3StorageService.download(key);

        byte[] imageBytes = image.asByteArray();

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(
                        storedImage.getContentType()
                ))
                .contentLength(imageBytes.length)
                .body(imageBytes);
    }

    @DeleteMapping("/{key:.+}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> deleteImage(
            @PathVariable String key
    ) {
        storedImageService.delete(key);

        return ResponseEntity.noContent().build();
    }
}
