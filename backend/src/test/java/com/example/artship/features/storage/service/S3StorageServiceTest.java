package com.example.artship.features.storage.service;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.Mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import com.example.artship.features.storage.config.S3StorageProperties;
import com.example.artship.features.storage.exception.StorageException;

import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@ExtendWith(MockitoExtension.class)
class S3StorageServiceTest {

    @Mock
    private S3Client s3Client;

    private S3StorageProperties properties;
    private S3StorageService storageService;

    private static final byte[] PNG_CONTENT = {
        (byte) 0x89, 0x50, 0x4E, 0x47,
        0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x00
    };

    private static final byte[] JPEG_CONTENT = {
        (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00
    };

    private static final byte[] WEBP_CONTENT = {
        'R', 'I', 'F', 'F',
        0x00, 0x00, 0x00, 0x00,
        'W', 'E', 'B', 'P'
    };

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
    void uploadShouldStorePngAndReturnKey() {
        MockMultipartFile file = createFile(
                "image.png",
                "image/png",
                PNG_CONTENT
        );

        String key = storageService.upload(file);

        assertNotNull(key);
        assertTrue(key.endsWith(".png"));

        verify(s3Client).putObject(
                any(PutObjectRequest.class),
                any(RequestBody.class)
        );
    }

    @Test
    void uploadShouldAcceptJpeg() {
        String key = storageService.upload(createFile(
                "image.jpg",
                "image/jpeg",
                JPEG_CONTENT
        ));

        assertTrue(key.endsWith(".jpg"));
        verify(s3Client).putObject(
                any(PutObjectRequest.class),
                any(RequestBody.class)
        );
    }

    @Test
    void uploadShouldAcceptWebp() {
        String key = storageService.upload(createFile(
                "image.webp",
                "image/webp",
                WEBP_CONTENT
        ));

        assertTrue(key.endsWith(".webp"));
        verify(s3Client).putObject(
                any(PutObjectRequest.class),
                any(RequestBody.class)
        );
    }

    @Test
    void uploadShouldRejectEmptyFile() {
        MockMultipartFile file = createFile(
                "empty.png",
                "image/png",
                new byte[0]
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );

        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadShouldRejectFileLargerThanLimit() {
        byte[] content = new byte[10 * 1024 * 1024 + 1];

        MockMultipartFile file = createFile(
                "large.png",
                "image/png",
                content
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );

        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadShouldRejectUnsupportedContentType() {
        MockMultipartFile file = createFile(
                "image.gif",
                "image/gif",
                PNG_CONTENT
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );

        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadShouldRejectContentTypeMismatch() {
        MockMultipartFile file = createFile(
                "image.png",
                "image/png",
                JPEG_CONTENT
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );

        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadShouldRejectInvalidImageContent() {
        MockMultipartFile file = createFile(
                "image.png",
                "image/png",
                "not an image".getBytes()
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.upload(file)
        );

        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadShouldWrapSdkException() {
        MockMultipartFile file = createFile(
                "image.png",
                "image/png",
                PNG_CONTENT
        );

        when(s3Client.putObject(
                any(PutObjectRequest.class),
                any(RequestBody.class)
        )).thenThrow(SdkClientException.create("Connection failed"));

        assertThrows(
                StorageException.class,
                () -> storageService.upload(file)
        );
    }

    @Test
    void downloadShouldReturnImageBytes() {
        ResponseBytes<GetObjectResponse> response
                = ResponseBytes.fromByteArray(
                        GetObjectResponse.builder()
                                .contentType("image/png")
                                .build(),
                        PNG_CONTENT
                );

        when(s3Client.getObjectAsBytes(any(GetObjectRequest.class)))
                .thenReturn(response);

        ResponseBytes<GetObjectResponse> result
                = storageService.download("image.png");

        assertArrayEquals(PNG_CONTENT, result.asByteArray());
    }

    @Test
    void downloadShouldWrapSdkException() {
        when(s3Client.getObjectAsBytes(any(GetObjectRequest.class)))
                .thenThrow(SdkClientException.create("Connection failed"));

        assertThrows(
                StorageException.class,
                () -> storageService.download("image.png")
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
    void deleteShouldWrapSdkException() {
        when(s3Client.deleteObject(any(DeleteObjectRequest.class)))
                .thenThrow(SdkClientException.create("Connection failed"));

        assertThrows(
                StorageException.class,
                () -> storageService.delete("image.png")
        );
    }

    private MockMultipartFile createFile(
            String filename,
            String contentType,
            byte[] content
    ) {
        return new MockMultipartFile(
                "file",
                filename,
                contentType,
                content
        );
    }
}
