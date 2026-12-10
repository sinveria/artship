package com.example.artship.features.storage.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import com.example.artship.features.storage.config.S3StorageProperties;
import com.example.artship.features.storage.exception.StorageException;

@ExtendWith(MockitoExtension.class)
class S3StorageServiceTest {

    @Mock
    private S3Client s3Client;

    private S3StorageProperties properties;
    private S3StorageService storageService;

    @BeforeEach
    void setUp() {
        properties = new S3StorageProperties();
        storageService = new S3StorageService(
                s3Client,
                properties,
                "artship-images"
        );
    }

    @Test
    void uploadShouldStoreImageAndReturnKey() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                "image content".getBytes()
        );

        String key = storageService.upload(file);

        assertNotNull(key);
        org.junit.jupiter.api.Assertions.assertTrue(key.endsWith(".png"));

        verify(s3Client).putObject(
                any(PutObjectRequest.class),
                any(software.amazon.awssdk.core.sync.RequestBody.class)
        );
    }

    @Test
    void uploadShouldRejectEmptyFile() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "empty.png",
                "image/png",
                new byte[0]
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );
    }

    @Test
    void uploadShouldRejectFileLargerThanLimit() {
        byte[] content = new byte[10 * 1024 * 1024 + 1];

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "large.png",
                "image/png",
                content
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );
    }

    @Test
    void uploadShouldRejectUnsupportedContentType() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.gif",
                "image/gif",
                "image content".getBytes()
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );
    }

    @Test
    void uploadShouldWrapS3Exception() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                "image content".getBytes()
        );

        when(s3Client.putObject(
                any(PutObjectRequest.class),
                any(software.amazon.awssdk.core.sync.RequestBody.class)
        )).thenThrow(S3Exception.builder()
                .message("S3 error")
                .statusCode(500)
                .build());

        assertThrows(
                StorageException.class,
                () -> storageService.upload(file)
        );
    }

    @Test
    void downloadShouldReturnImageBytes() {
        byte[] content = "image content".getBytes();

        ResponseBytes<GetObjectResponse> response
                = ResponseBytes.fromByteArray(
                        GetObjectResponse.builder()
                                .contentType("image/png")
                                .build(),
                        content
                );

        when(s3Client.getObjectAsBytes(any(GetObjectRequest.class)))
                .thenReturn(response);

        ResponseBytes<GetObjectResponse> result
                = storageService.download("image.png");

        assertEquals(
                "image content",
                new String(result.asByteArray())
        );
    }

    @Test
    void downloadShouldRejectBlankKey() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.download(" ")
        );
    }

    @Test
    void deleteShouldRemoveImage() {
        storageService.delete("image.png");

        verify(s3Client).deleteObject(any(DeleteObjectRequest.class));
    }

    @Test
    void deleteShouldRejectBlankKey() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.delete("")
        );
    }

    @Test
    void deleteShouldWrapS3Exception() {
        when(s3Client.deleteObject(any(DeleteObjectRequest.class)))
                .thenThrow(S3Exception.builder()
                        .message("S3 error")
                        .statusCode(500)
                        .build());

        assertThrows(
                StorageException.class,
                () -> storageService.delete("image.png")
        );
    }
}
