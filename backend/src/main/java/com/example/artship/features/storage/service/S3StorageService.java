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
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Service
public class S3StorageService {

    private static final Map<String, String> EXTENSIONS = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    private static final byte[] PNG_SIGNATURE = {
        (byte) 0x89, 0x50, 0x4E, 0x47,
        0x0D, 0x0A, 0x1A, 0x0A
    };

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
        validateFileMetadata(file);

        byte[] content;

        try {
            content = file.getBytes();
        } catch (IOException exception) {
            throw new StorageException(
                    "Не удалось прочитать загруженный файл",
                    exception
            );
        }

        if (content.length == 0) {
            throw new IllegalArgumentException(
                    "Файл не должен быть пустым"
            );
        }

        if (content.length > properties.getMaxFileSize()) {
            throw new IllegalArgumentException(
                    "Размер изображения превышает допустимый предел"
            );
        }

        String declaredContentType = file.getContentType()
                .toLowerCase(Locale.ROOT);

        String actualContentType = detectContentType(content);

        if (!declaredContentType.equals(actualContentType)) {
            throw new IllegalArgumentException(
                    "Фактический формат файла не соответствует заявленному"
            );
        }

        String key = UUID.randomUUID()
                + EXTENSIONS.get(actualContentType);

        try {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(actualContentType)
                    .contentLength((long) content.length)
                    .build();

            s3Client.putObject(
                    request,
                    RequestBody.fromBytes(content)
            );

            return key;

        } catch (SdkException exception) {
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

        } catch (SdkException exception) {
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

        } catch (SdkException exception) {
            throw new StorageException(
                    "Не удалось удалить изображение из хранилища",
                    exception
            );
        }
    }

    private void validateFileMetadata(MultipartFile file) {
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

    private String detectContentType(byte[] content) {
        if (content.length >= PNG_SIGNATURE.length
                && startsWith(content, PNG_SIGNATURE)) {
            return "image/png";
        }

        if (content.length >= 3
                && (content[0] & 0xFF) == 0xFF
                && (content[1] & 0xFF) == 0xD8
                && (content[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }

        if (content.length >= 12
                && content[0] == 'R'
                && content[1] == 'I'
                && content[2] == 'F'
                && content[3] == 'F'
                && content[8] == 'W'
                && content[9] == 'E'
                && content[10] == 'B'
                && content[11] == 'P') {
            return "image/webp";
        }

        throw new IllegalArgumentException(
                "Содержимое файла не является поддерживаемым изображением"
        );
    }

    private boolean startsWith(byte[] content, byte[] signature) {
        for (int i = 0; i < signature.length; i++) {
            if (content[i] != signature[i]) {
                return false;
            }
        }

        return true;
    }

    private void validateKey(String key) {
        if (key == null || key.isBlank()) {
            throw new IllegalArgumentException(
                    "Ключ изображения не должен быть пустым"
            );
        }
    }
}
