package com.example.artship.features.auth.security;

import java.io.IOException;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtTokenUtil jwtTokenUtil;

    @Mock
    private UserRepository userRepository;

    @Mock
    private FilterChain filterChain;

    @InjectMocks
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private MockHttpServletRequest request;
    private MockHttpServletResponse response;

    @BeforeEach
    void setUp() {
        request = new MockHttpServletRequest();
        response = new MockHttpServletResponse();
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void shouldContinueFilterChainWhenAuthorizationHeaderIsMissing()
            throws ServletException, IOException {

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        verify(filterChain).doFilter(request, response);
        verify(jwtTokenUtil, never()).validateToken(
                org.mockito.ArgumentMatchers.anyString()
        );
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void shouldContinueFilterChainWhenAuthorizationHeaderIsNotBearer()
            throws ServletException, IOException {

        request.addHeader(HttpHeaders.AUTHORIZATION, "Basic credentials");

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        verify(filterChain).doFilter(request, response);
        verify(jwtTokenUtil, never()).validateToken(
                org.mockito.ArgumentMatchers.anyString()
        );
    }

    @Test
    void shouldContinueFilterChainWhenTokenIsInvalid()
            throws ServletException, IOException {

        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer invalid-token");
        when(jwtTokenUtil.validateToken("invalid-token")).thenReturn(false);

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        verify(filterChain).doFilter(request, response);
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(userRepository, never()).findByUsername(
                org.mockito.ArgumentMatchers.anyString()
        );
    }

    @Test
    void shouldAuthenticateVerifiedUser()
            throws ServletException, IOException {

        User user = org.mockito.Mockito.mock(User.class);
        org.mockito.Mockito.lenient().when(user.getUsername()).thenReturn("testuser");
        org.mockito.Mockito.lenient().when(user.isEmailVerified()).thenReturn(true);

        com.example.artship.entities.user.model.UserRole role
                = org.mockito.Mockito.mock(
                        com.example.artship.entities.user.model.UserRole.class
                );

        when(user.getUserRole()).thenReturn(role);
        when(role.getCode()).thenReturn("USER");

        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer valid-token");

        when(jwtTokenUtil.validateToken("valid-token")).thenReturn(true);
        when(jwtTokenUtil.getUsernameFromToken("valid-token"))
                .thenReturn("testuser");
        when(userRepository.findByUsername("testuser"))
                .thenReturn(Optional.of(user));

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        Authentication authentication
                = SecurityContextHolder.getContext().getAuthentication();

        assertNotNull(authentication);
        assertEquals(true, authentication.getPrincipal() instanceof CustomUserDetails);
        assertEquals("testuser", ((CustomUserDetails) authentication.getPrincipal()).getUsername());
        assertEquals(
                "ROLE_USER",
                authentication.getAuthorities().iterator().next().getAuthority()
        );

        verify(filterChain).doFilter(request, response);
    }

    @Test
    void shouldAuthenticateUserWhenEmailIsNotVerified()
            throws ServletException, IOException {

        User user = org.mockito.Mockito.mock(User.class);
        when(user.getUsername()).thenReturn("testuser");

        com.example.artship.entities.user.model.UserRole role
                = org.mockito.Mockito.mock(
                        com.example.artship.entities.user.model.UserRole.class
                );

        when(user.getUserRole()).thenReturn(role);
        when(role.getCode()).thenReturn("USER");

        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer valid-token");

        when(jwtTokenUtil.validateToken("valid-token")).thenReturn(true);
        when(jwtTokenUtil.getUsernameFromToken("valid-token"))
                .thenReturn("testuser");
        when(userRepository.findByUsername("testuser"))
                .thenReturn(Optional.of(user));

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        Authentication authentication
                = SecurityContextHolder.getContext().getAuthentication();

        assertNotNull(authentication);
        assertEquals(true, authentication.getPrincipal() instanceof CustomUserDetails);
        assertEquals("testuser", ((CustomUserDetails) authentication.getPrincipal()).getUsername());
        assertEquals(
                "ROLE_USER",
                authentication.getAuthorities().iterator().next().getAuthority()
        );
        assertEquals(200, response.getStatus());

        verify(filterChain).doFilter(request, response);
    }

    @Test
    void shouldContinueFilterChainWhenUserDoesNotExist()
            throws ServletException, IOException {

        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer valid-token");

        when(jwtTokenUtil.validateToken("valid-token")).thenReturn(true);
        when(jwtTokenUtil.getUsernameFromToken("valid-token"))
                .thenReturn("unknown");
        when(userRepository.findByUsername("unknown"))
                .thenReturn(Optional.empty());

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        verify(filterChain).doFilter(request, response);
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void shouldNotReplaceExistingAuthentication()
            throws ServletException, IOException {

        Authentication existingAuthentication
                = org.mockito.Mockito.mock(Authentication.class);

        SecurityContextHolder.getContext()
                .setAuthentication(existingAuthentication);

        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer valid-token");

        jwtAuthenticationFilter.doFilterInternal(
                request,
                response,
                filterChain
        );

        assertEquals(
                existingAuthentication,
                SecurityContextHolder.getContext().getAuthentication()
        );

        verify(jwtTokenUtil, never()).validateToken(
                org.mockito.ArgumentMatchers.anyString()
        );
        verify(filterChain).doFilter(request, response);
    }
}
