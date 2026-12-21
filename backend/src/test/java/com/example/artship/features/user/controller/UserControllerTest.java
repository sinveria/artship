package com.example.artship.features.user.controller;

import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.auth.security.JwtTokenUtil;
import com.example.artship.features.user.dto.UpdateProfileRequest;
import com.example.artship.features.user.mapper.UserMapper;
import com.example.artship.features.user.service.UserService;
import com.example.artship.features.user.service.AccountDeletionService;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.security.Principal;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(UserController.class)
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private UserService userService;

    @MockBean
    private UserMapper userMapper;

    @MockBean
    private AccountDeletionService accountDeletionService;

    @MockBean
    private JwtTokenUtil jwtTokenUtil;

    @MockBean
    private UserRepository userRepository;

    @Test
    void updateMyProfileShouldUpdateCurrentUser() throws Exception {
        User updatedUser = new User(
                "testuser",
                "test@example.com",
                "hashed-password"
        );

        Principal principal = () -> "testuser";

        when(userService.updateProfile(
                eq("testuser"),
                any(UpdateProfileRequest.class)
        )).thenReturn(updatedUser);

        when(userMapper.toDto(updatedUser)).thenReturn(null);

        mockMvc.perform(put("/api/users/me")
                .principal(principal)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                            "displayName": "Test User",
                            "avatarUrl": "https://example.com/avatar.png",
                            "bio": "Test biography",
                            "isPublic": true
                        }
                        """))
                .andExpect(status().isOk());

        verify(userService).updateProfile(
                eq("testuser"),
                any(UpdateProfileRequest.class)
        );

        verify(userMapper).toDto(updatedUser);
    }

    @Test
    void updateMyProfileShouldReturnUnauthorizedWithoutPrincipal()
            throws Exception {

        mockMvc.perform(put("/api/users/me")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                            "displayName": "Test User"
                        }
                        """))
                .andExpect(status().isUnauthorized());

        verify(userService, never())
                .updateProfile(anyString(), any());
    }
}
