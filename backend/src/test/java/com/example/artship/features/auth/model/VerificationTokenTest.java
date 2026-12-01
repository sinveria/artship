package com.example.artship.features.auth.model;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.Test;

import com.example.artship.entities.user.model.User;
import com.example.artship.features.auth.model.VerificationToken.TokenType;

class VerificationTokenTest {

    @Test
    void constructorShouldInitializeTokenFields() {
        User user = new User(
                "testuser",
                "test@example.com",
                "encoded-password"
        );

        LocalDateTime expiryDate = LocalDateTime.now().plusHours(1);

        VerificationToken token = new VerificationToken(
                "hashed-token",
                user,
                TokenType.EMAIL_VERIFICATION,
                expiryDate
        );

        assertEquals("hashed-token", token.getTokenHash());
        assertEquals(user, token.getUser());
        assertEquals(TokenType.EMAIL_VERIFICATION, token.getTokenType());
        assertEquals(expiryDate, token.getExpiryDate());
        assertNotNull(token.getCreatedAt());
        assertFalse(token.isUsed());
    }

    @Test
    void newTokenShouldBeValid() {
        VerificationToken token = createValidToken();

        assertTrue(token.isValid());
        assertFalse(token.isExpired());
    }

    @Test
    void expiredTokenShouldNotBeValid() {
        VerificationToken token = new VerificationToken(
                "hashed-token",
                createUser(),
                TokenType.PASSWORD_RESET,
                LocalDateTime.now().minusMinutes(1)
        );

        assertTrue(token.isExpired());
        assertFalse(token.isValid());
    }

    @Test
    void usedTokenShouldNotBeValid() {
        VerificationToken token = createValidToken();

        token.markAsUsed();

        assertTrue(token.isUsed());
        assertFalse(token.isValid());
    }

    @Test
    void tokenWithNullExpiryDateShouldBeExpired() {
        VerificationToken token = new VerificationToken(
                "hashed-token",
                createUser(),
                TokenType.EMAIL_VERIFICATION,
                null
        );

        assertTrue(token.isExpired());
        assertFalse(token.isValid());
    }

    @Test
    void markAsUsedShouldSetUsedFlag() {
        VerificationToken token = createValidToken();

        token.markAsUsed();

        assertTrue(token.isUsed());
    }

    private VerificationToken createValidToken() {
        return new VerificationToken(
                "hashed-token",
                createUser(),
                TokenType.EMAIL_VERIFICATION,
                LocalDateTime.now().plusHours(1)
        );
    }

    private User createUser() {
        return new User(
                "testuser",
                "test@example.com",
                "encoded-password"
        );
    }
}
