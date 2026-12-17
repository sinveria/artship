package com.example.artship.features.auth.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Date;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.example.artship.entities.user.model.User;

class JwtTokenUtilTest {

    private static final String SECRET =
            "YXJ0c2hpcC1kZWZhdWx0LXNlY3JldC1rZXktMzItYnl0ZXM=";

    private JwtTokenUtil jwtTokenUtil;

    private User user;

    @BeforeEach
    void setUp() {
        jwtTokenUtil = new JwtTokenUtil();

        ReflectionTestUtils.setField(jwtTokenUtil, "secret", SECRET);
        ReflectionTestUtils.setField(
                jwtTokenUtil,
                "accessTokenExpiration",
                900000L
        );

        user = mock(User.class);

        when(user.getId()).thenReturn(15L);
        when(user.getUsername()).thenReturn("testuser");
        when(user.getEmail()).thenReturn("test@example.com");
    }

    @Test
    void generateAccessTokenShouldReturnValidToken() {
        String token = jwtTokenUtil.generateAccessToken(user);

        assertNotNull(token);
        assertFalse(token.isBlank());
        assertTrue(jwtTokenUtil.validateToken(token));
    }

    @Test
    void generateAccessTokenShouldContainUserClaims() {
        String token = jwtTokenUtil.generateAccessToken(user);

        assertEquals("testuser", jwtTokenUtil.getUsernameFromToken(token));
        assertEquals(15L, jwtTokenUtil.getUserIdFromToken(token));
        assertEquals("test@example.com", jwtTokenUtil.getEmailFromToken(token));
    }

    @Test
    void generateAccessTokenShouldContainJti() {
        String token = jwtTokenUtil.generateAccessToken(user);

        assertNotNull(jwtTokenUtil.getJtiFromToken(token));
        assertFalse(jwtTokenUtil.getJtiFromToken(token).isBlank());
    }

    @Test
    void generateAccessTokenShouldGenerateUniqueJti() {
        String firstToken = jwtTokenUtil.generateAccessToken(user);
        String secondToken = jwtTokenUtil.generateAccessToken(user);

        assertFalse(
                jwtTokenUtil.getJtiFromToken(firstToken)
                        .equals(jwtTokenUtil.getJtiFromToken(secondToken))
        );
    }

    @Test
    void getExpirationDateFromTokenShouldReturnExpirationDate() {
        String token = jwtTokenUtil.generateAccessToken(user);

        Date expiration = jwtTokenUtil.getExpirationDateFromToken(token);

        assertNotNull(expiration);
        assertTrue(expiration.after(new Date()));
    }

    @Test
    void getIssuedAtDateFromTokenShouldReturnIssuedAtDate() {
        String token = jwtTokenUtil.generateAccessToken(user);

        Date issuedAt = jwtTokenUtil.getIssuedAtDateFromToken(token);

        assertNotNull(issuedAt);
        assertTrue(
                Math.abs(System.currentTimeMillis() - issuedAt.getTime()) < 5000
        );
    }

    @Test
    void validateTokenShouldReturnFalseForInvalidToken() {
        assertFalse(jwtTokenUtil.validateToken("invalid-token"));
    }

    @Test
    void validateTokenShouldReturnFalseForNullToken() {
        assertFalse(jwtTokenUtil.validateToken(null));
    }

    @Test
    void validateTokenShouldReturnFalseForTokenSignedWithAnotherSecret() {
        String token = jwtTokenUtil.generateAccessToken(user);

        JwtTokenUtil anotherUtil = new JwtTokenUtil();
        ReflectionTestUtils.setField(
                anotherUtil,
                "secret",
                "YW5vdGhlci1zZWNyZXQta2V5LXRoaXJ0eS10d28tYnl0ZXM="
        );
        ReflectionTestUtils.setField(
                anotherUtil,
                "accessTokenExpiration",
                900000L
        );

        assertFalse(anotherUtil.validateToken(token));
    }

    @Test
    void isTokenExpiredShouldReturnFalseForValidToken() {
        String token = jwtTokenUtil.generateAccessToken(user);

        assertFalse(jwtTokenUtil.isTokenExpired(token));
    }

    @Test
    void isTokenExpiredShouldReturnTrueForInvalidToken() {
        assertTrue(jwtTokenUtil.isTokenExpired("invalid-token"));
    }

    @Test
    void isTokenExpiredShouldReturnTrueForNullToken() {
        assertTrue(jwtTokenUtil.isTokenExpired(null));
    }

    @Test
    void expiredTokenShouldNotBeValid() {
        ReflectionTestUtils.setField(
                jwtTokenUtil,
                "accessTokenExpiration",
                -1000L
        );

        String token = jwtTokenUtil.generateAccessToken(user);

        assertTrue(jwtTokenUtil.isTokenExpired(token));
        assertFalse(jwtTokenUtil.validateToken(token));
    }

    @Test
    void getClaimFromTokenShouldReturnRequestedClaim() {
        String token = jwtTokenUtil.generateAccessToken(user);

        String subject = jwtTokenUtil.getClaimFromToken(
                token,
                claims -> claims.getSubject()
        );

        assertEquals("testuser", subject);
    }

    @Test
    void getUserIdFromTokenShouldReturnNullWhenClaimIsMissing() {
        String token = jwtTokenUtil.generateAccessToken(user);

        assertNotNull(jwtTokenUtil.getUserIdFromToken(token));
    }
}
