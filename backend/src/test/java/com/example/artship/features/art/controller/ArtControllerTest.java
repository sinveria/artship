package com.example.artship.features.art.controller;

import com.example.artship.app.exception.GlobalExceptionHandler;
import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.art.mapper.ArtMapper;
import com.example.artship.features.art.service.ArtService;
import com.example.artship.features.auth.security.JwtTokenUtil;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.web.servlet.MockMvc;

import org.mockito.ArgumentCaptor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(ArtController.class)
@Import({ArtMapper.class, GlobalExceptionHandler.class})
class ArtControllerTest {

    @Autowired private MockMvc mockMvc;
    @MockBean private ArtService artService;
    @MockBean private JwtTokenUtil jwtTokenUtil;
    @MockBean private UserRepository userRepository;

    @Test
    void getArtsShouldReturnPublicArtsPage() throws Exception {
        when(artService.getPublicArts(any(Pageable.class)))
                .thenAnswer(invocation -> Page.empty(invocation.getArgument(0)));

        mockMvc.perform(get("/api/arts")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").value(0));

        verify(artService).getPublicArts(any(Pageable.class));
    }

    @Test
    void getArtByIdShouldReturnNotFoundWhenArtDoesNotExist() throws Exception {
        when(artService.getArtByIdForViewing(1L))
                .thenThrow(new IllegalArgumentException("Арт не найден"));
        mockMvc.perform(get("/api/arts/1")).andExpect(status().isNotFound());
    }

    @Test
    void getArtByIdShouldReturnForbiddenForPrivateArtWithoutPermission() throws Exception {
        when(artService.getArtByIdForViewing(1L))
                .thenThrow(new AccessDeniedException("Недостаточно прав"));
        mockMvc.perform(get("/api/arts/1"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void getArtByIdShouldReturnArtWhenAccessIsAllowed() throws Exception {
        Art art = new Art("Public Art", "image.png", null);
        when(artService.getArtByIdForViewing(1L)).thenReturn(art);
        mockMvc.perform(get("/api/arts/1")).andExpect(status().isOk());
        verify(artService).getArtByIdForViewing(1L);
    }

    @Test
    void deleteArtShouldReturnNoContent() throws Exception {
        doNothing().when(artService).deleteArt(1L);
        mockMvc.perform(delete("/api/arts/1")).andExpect(status().isNoContent());
        verify(artService).deleteArt(1L);
    }

    @Test
    void searchArtsShouldTrimTitleAndUseRequestedPagination() throws Exception {
        when(artService.searchByTitle(eq("portrait"), any(Pageable.class)))
                .thenAnswer(invocation -> Page.empty(invocation.getArgument(1)));
        mockMvc.perform(get("/api/arts/search").param("title", "  portrait  ")
                .param("page", "2").param("size", "10")).andExpect(status().isOk());
        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(artService).searchByTitle(eq("portrait"), pageableCaptor.capture());
        Pageable pageable = pageableCaptor.getValue();
        assertEquals(2, pageable.getPageNumber());
        assertEquals(10, pageable.getPageSize());
        assertEquals("createdAt", pageable.getSort().getOrderFor("createdAt").getProperty());
    }

    @Test
    void searchArtsShouldRejectBlankTitle() throws Exception {
        mockMvc.perform(get("/api/arts/search").param("title", "   "))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(artService);
    }

    @Test
    void getArtsShouldRejectNegativePage() throws Exception {
        mockMvc.perform(get("/api/arts").param("page", "-1"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(artService);
    }

    @Test
    void getArtsShouldRejectZeroPageSize() throws Exception {
        mockMvc.perform(get("/api/arts").param("size", "0"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(artService);
    }

    @Test
    void getArtsShouldRejectPageSizeAboveMaximum() throws Exception {
        mockMvc.perform(get("/api/arts").param("size", "101"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(artService);
    }
}
