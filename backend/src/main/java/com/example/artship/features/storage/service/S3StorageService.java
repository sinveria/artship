package com.example.artship.features.storage.service;

import java.io.IOException;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.example.artship.features.storage.config.S3StorageProperties;
import com.example.artship.features.storage.exception.StorageException;

import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

@Service
public class S3StorageService {

    private static final Map<String, String> EXTENSIONS = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    private final S3Client s3Client;
    private final S3StorageProperties properties;
    private final String bucket;

    public S3StorageService(
            S3Client s3Client,
            S3StorageProperties properties,
            @Value("${S3_BUCKET:artship-images}") String bucket
    ) {
        this.s3Client = s3Client;
        this.properties = properties;
        this.bucket = bucket;
    }

    public String upload(MultipartFile file) {
        validateFile(file);

        String contentType = file.getContentType()
                .toLowerCase(Locale.ROOT);

        String key = UUID.randomUUID()
                + EXTENSIONS.get(contentType);

        try {
            byte[] content = file.getBytes();

            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(contentType)
                    .contentLength((long) content.length)
                    .build();

            s3Client.putObject(
                    request,
                    RequestBody.fromBytes(content)
            );

            return key;

        } catch (IOException | S3Exception exception) {
            throw new StorageException(
                    "Не удалось загрузить изображение в хранилище",
                    exception
            );
        }
    }

    public ResponseBytes<GetObjectResponse> download(String key) {
        validateKey(key);

        try {
            GetObjectRequest request = GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();

            return s3Client.getObjectAsBytes(request);

        } catch (S3Exception exception) {
            throw new StorageException(
                    "Не удалось получить изображение из хранилища",
                    exception
            );
        }
    }

    public void delete(String key) {
        validateKey(key);

        try {
            DeleteObjectRequest request = DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();

            s3Client.deleteObject(request);

        } catch (S3Exception exception) {
            throw new StorageException(
                    "Не удалось удалить изображение из хранилища",
                    exception
            );
        }
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Файл не должен быть пустым"
            );
        }

        if (file.getSize() > properties.getMaxFileSize()) {
            throw new IllegalArgumentException(
                    "Размер изображения превышает допустимый предел"
            );
        }

        String contentType = file.getContentType();

        if (contentType == null
                || !properties.getAllowedContentTypes()
                        .contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException(
                    "Недопустимый формат изображения"
            );
        }
    }

    private void validateKey(String key) {
        if (key == null || key.isBlank()) {
            throw new IllegalArgumentException(
                    "Ключ изображения не должен быть пустым"
            );
        }
    }
}
