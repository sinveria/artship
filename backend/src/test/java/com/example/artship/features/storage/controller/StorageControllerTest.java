package com.example.artship.features.storage.controller;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import com.example.artship.entities.storage.model.StoredImage;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.auth.security.JwtTokenUtil;
import com.example.artship.features.storage.service.S3StorageService;
import com.example.artship.features.storage.service.StoredImageService;

import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(StorageController.class)
class StorageControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private StoredImageService storedImageService;

    @MockBean
    private S3StorageService s3StorageService;

    @MockBean
    private JwtTokenUtil jwtTokenUtil;

    @MockBean
    private UserRepository userRepository;

    @Test
    void uploadShouldReturnImageInformation() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                MediaType.IMAGE_PNG_VALUE,
                "image-content".getBytes(StandardCharsets.UTF_8)
        );

        StoredImage storedImage = new StoredImage(
                "test-image.png",
                new User(1L),
                MediaType.IMAGE_PNG_VALUE,
                file.getSize()
        );

        ReflectionTestUtils.setField(storedImage, "id", 1L);

        when(storedImageService.upload(any()))
                .thenReturn(storedImage);

        mockMvc.perform(multipart("/api/storage/images")
                .file(file))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.key").value("test-image.png"))
                .andExpect(jsonPath("$.contentType")
                        .value(MediaType.IMAGE_PNG_VALUE))
                .andExpect(jsonPath("$.size").value(file.getSize()))
                .andExpect(jsonPath("$.url")
                        .value("/api/storage/images/test-image.png"));

        verify(storedImageService).upload(any());
        verifyNoInteractions(s3StorageService);
    }

    @Test
    void getImageShouldReturnImageBytesAndCorrectHeaders()
            throws Exception {

        byte[] imageBytes = "image-content"
                .getBytes(StandardCharsets.UTF_8);

        StoredImage storedImage = new StoredImage(
                "test-image.png",
                new User(1L),
                MediaType.IMAGE_PNG_VALUE,
                imageBytes.length
        );

        when(storedImageService.getByKey("test-image.png"))
                .thenReturn(storedImage);

        ResponseBytes<GetObjectResponse> responseBytes
                = ResponseBytes.fromByteArray(
                        GetObjectResponse.builder().build(),
                        imageBytes
                );

        when(s3StorageService.download("test-image.png"))
                .thenReturn(responseBytes);

        mockMvc.perform(get("/api/storage/images/test-image.png"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(imageBytes))
                .andExpect(header().longValue(
                        "Content-Length",
                        imageBytes.length
                ));

        verify(storedImageService).getByKey("test-image.png");
        verify(s3StorageService).download("test-image.png");
    }

    @Test
    void getImageShouldReturnNotFoundWhenImageDoesNotExist()
            throws Exception {

        when(storedImageService.getByKey("missing.png"))
                .thenThrow(new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Изображение не найдено"
                ));

        mockMvc.perform(get("/api/storage/images/missing.png"))
                .andExpect(status().isNotFound());

        verify(storedImageService).getByKey("missing.png");
        verifyNoInteractions(s3StorageService);
    }

    @Test
    void deleteImageShouldReturnNoContent() throws Exception {
        doNothing().when(storedImageService).delete("test-image.png");

        mockMvc.perform(delete("/api/storage/images/test-image.png"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        verify(storedImageService).delete("test-image.png");
        verifyNoInteractions(s3StorageService);
    }

    @Test
    void deleteImageShouldReturnConflictWhenImageIsInUse()
            throws Exception {

        doThrow(new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Нельзя удалить используемое изображение"
        )).when(storedImageService).delete("used-image.png");

        mockMvc.perform(delete("/api/storage/images/used-image.png"))
                .andExpect(status().isConflict());

        verify(storedImageService).delete("used-image.png");
        verifyNoInteractions(s3StorageService);
    }
}
