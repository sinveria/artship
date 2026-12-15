package com.example.artship.features.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.auth.model.VerificationToken;
import com.example.artship.features.auth.model.VerificationToken.TokenType;
import com.example.artship.features.auth.repository.RefreshTokenRepository;
import com.example.artship.features.auth.repository.VerificationTokenRepository;
import com.example.artship.features.auth.request.AuthRequest;
import com.example.artship.features.auth.security.JwtTokenUtil;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    @Mock
    private JwtTokenUtil jwtTokenUtil;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private VerificationTokenRepository verificationTokenRepository;

    @Mock
    private EmailService emailService;

    @Mock
    private AuthRequest authRequest;

    @Mock
    private User user;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                userRepository,
                passwordEncoder,
                jwtTokenUtil,
                refreshTokenService,
                refreshTokenRepository,
                verificationTokenRepository,
                emailService
        );

        ReflectionTestUtils.setField(
                authService,
                "verificationTokenExpirationMinutes",
                1440L
        );

        ReflectionTestUtils.setField(
                authService,
                "passwordResetTokenExpirationMinutes",
                60L
        );
    }

    @Test
    void registerShouldSaveUserCreateVerificationTokenAndSendEmail() {
        when(authRequest.getUsername()).thenReturn("testuser");
        when(authRequest.getEmail()).thenReturn("test@example.com");
        when(authRequest.getPassword()).thenReturn("password123");

        when(userRepository.existsByUsername("testuser"))
                .thenReturn(false);
        when(userRepository.existsByEmail("test@example.com"))
                .thenReturn(false);

        when(passwordEncoder.encode("password123"))
                .thenReturn("encoded-password");

        when(userRepository.save(any(User.class)))
                .thenReturn(user);
        when(user.getEmail()).thenReturn("test@example.com");
        when(user.getUsername()).thenReturn("testuser");

        User result = authService.register(authRequest);

        assertNotNull(result);

        verify(userRepository).save(any(User.class));
        verify(verificationTokenRepository).save(any(VerificationToken.class));
        verify(emailService).sendVerificationEmail(
                eq("test@example.com"),
                eq("testuser"),
                anyString()
        );
    }

    @Test
    void registerShouldThrowWhenUsernameAlreadyExists() {
        when(authRequest.getUsername()).thenReturn("testuser");
        when(userRepository.existsByUsername("testuser"))
                .thenReturn(true);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(authRequest)
        );

        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(emailService);
    }

    @Test
    void registerShouldThrowWhenEmailAlreadyExists() {
        when(authRequest.getUsername()).thenReturn("testuser");
        when(authRequest.getEmail()).thenReturn("test@example.com");

        when(userRepository.existsByUsername("testuser"))
                .thenReturn(false);
        when(userRepository.existsByEmail("test@example.com"))
                .thenReturn(true);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(authRequest)
        );

        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(emailService);
    }


    @Test
    void authenticateShouldRejectUserWithUnverifiedEmail() {
        when(authRequest.getUsername()).thenReturn("testuser");
        when(authRequest.getPassword()).thenReturn("password123");
        when(userRepository.findByUsername("testuser"))
                .thenReturn(Optional.of(user));
        when(passwordEncoder.matches("password123", "encoded-password"))
                .thenReturn(true);
        when(user.getPasswordHash()).thenReturn("encoded-password");
        when(user.isEmailVerified()).thenReturn(false);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.authenticate(
                        authRequest,
                        org.mockito.Mockito.mock(HttpServletRequest.class),
                        org.mockito.Mockito.mock(HttpServletResponse.class)
                )
        );

        verifyNoInteractions(jwtTokenUtil);
        verifyNoInteractions(refreshTokenService);
    }

    @Test
    void canAuthenticateShouldReturnFalseWhenEmailIsNotVerified() {
        when(userRepository.findByUsername("testuser"))
                .thenReturn(Optional.of(user));
        when(user.isEmailVerified()).thenReturn(false);

        assertFalse(authService.canAuthenticate("testuser", "password123"));

        verifyNoInteractions(passwordEncoder);
    }

    @Test
    void verifyEmailShouldMarkUserAndTokenAsVerified() {
        String rawToken = "verification-token";
        String tokenHash = hashToken(rawToken);

        VerificationToken token = new VerificationToken(
                tokenHash,
                user,
                TokenType.EMAIL_VERIFICATION,
                java.time.LocalDateTime.now().plusHours(1)
        );

        when(verificationTokenRepository
                .findByTokenHashAndTokenTypeAndUsedFalse(
                        tokenHash,
                        TokenType.EMAIL_VERIFICATION
                )).thenReturn(Optional.of(token));

        when(user.isEmailVerified()).thenReturn(false);
        when(user.getId()).thenReturn(1L);

        authService.verifyEmail(rawToken);

        verify(user).setEmailVerified(true);
        verify(userRepository).save(user);
        verify(verificationTokenRepository).save(token);

        assertFalse(token.isValid());
    }

    @Test
    void verifyEmailShouldThrowWhenTokenIsInvalid() {
        when(verificationTokenRepository
                .findByTokenHashAndTokenTypeAndUsedFalse(
                        anyString(),
                        eq(TokenType.EMAIL_VERIFICATION)
                )).thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.verifyEmail("invalid-token")
        );

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void resendVerificationEmailShouldCreateNewTokenAndSendEmail() {
        when(userRepository.findByEmail("test@example.com"))
                .thenReturn(Optional.of(user));

        when(user.isEmailVerified()).thenReturn(false);
        when(user.getId()).thenReturn(1L);
        when(user.getEmail()).thenReturn("test@example.com");
        when(user.getUsername()).thenReturn("testuser");

        authService.resendVerificationEmail("test@example.com");

        verify(verificationTokenRepository)
                .deleteAllByUser_IdAndTokenType(
                        1L,
                        TokenType.EMAIL_VERIFICATION
                );

        verify(verificationTokenRepository)
                .save(any(VerificationToken.class));

        verify(emailService).sendVerificationEmail(
                eq("test@example.com"),
                eq("testuser"),
                anyString()
        );
    }

    @Test
    void resendVerificationEmailShouldThrowWhenUserNotFound() {
        when(userRepository.findByEmail("missing@example.com"))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.resendVerificationEmail(
                        "missing@example.com"
                )
        );

        verifyNoInteractions(emailService);
    }

    @Test
    void resendVerificationEmailShouldThrowWhenEmailAlreadyVerified() {
        when(userRepository.findByEmail("test@example.com"))
                .thenReturn(Optional.of(user));
        when(user.isEmailVerified()).thenReturn(true);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.resendVerificationEmail(
                        "test@example.com"
                )
        );

        verifyNoInteractions(emailService);
        verify(verificationTokenRepository, never())
                .save(any(VerificationToken.class));
    }

    @Test
    void requestPasswordResetShouldDoNothingWhenUserDoesNotExist() {
        when(userRepository.findByEmail("missing@example.com"))
                .thenReturn(Optional.empty());

        authService.requestPasswordReset("missing@example.com");

        verifyNoInteractions(emailService);
        verify(verificationTokenRepository, never())
                .save(any(VerificationToken.class));
    }

    @Test
    void requestPasswordResetShouldCreateTokenAndSendEmail() {
        when(userRepository.findByEmail("test@example.com"))
                .thenReturn(Optional.of(user));

        when(user.getId()).thenReturn(1L);
        when(user.getEmail()).thenReturn("test@example.com");
        when(user.getUsername()).thenReturn("testuser");

        authService.requestPasswordReset("test@example.com");

        verify(verificationTokenRepository)
                .deleteAllByUser_IdAndTokenType(
                        1L,
                        TokenType.PASSWORD_RESET
                );

        verify(verificationTokenRepository)
                .save(any(VerificationToken.class));

        verify(emailService).sendPasswordResetEmail(
                eq("test@example.com"),
                eq("testuser"),
                anyString()
        );
    }

    @Test
    void resetPasswordShouldUpdatePasswordAndRevokeRefreshTokens() {
        String rawToken = "password-reset-token";
        String tokenHash = hashToken(rawToken);

        VerificationToken token = new VerificationToken(
                tokenHash,
                user,
                TokenType.PASSWORD_RESET,
                java.time.LocalDateTime.now().plusHours(1)
        );

        when(verificationTokenRepository
                .findByTokenHashAndTokenTypeAndUsedFalse(
                        tokenHash,
                        TokenType.PASSWORD_RESET
                )).thenReturn(Optional.of(token));

        when(user.getId()).thenReturn(1L);
        when(passwordEncoder.encode("newPassword123"))
                .thenReturn("encoded-new-password");

        authService.resetPassword(rawToken, "newPassword123");

        verify(user).setPasswordHash("encoded-new-password");
        verify(userRepository).save(user);
        verify(verificationTokenRepository).save(token);
        verify(refreshTokenService).revokeAllUserTokens(1L);

        assertFalse(token.isValid());
    }

    @Test
    void resetPasswordShouldThrowWhenPasswordIsBlank() {
        assertThrows(
                IllegalArgumentException.class,
                () -> authService.resetPassword(
                        "some-token",
                        " "
                )
        );

        verifyNoInteractions(passwordEncoder);
        verifyNoInteractions(refreshTokenService);
    }

    @Test
    void resetPasswordShouldThrowWhenTokenIsInvalid() {
        when(verificationTokenRepository
                .findByTokenHashAndTokenTypeAndUsedFalse(
                        anyString(),
                        eq(TokenType.PASSWORD_RESET)
                )).thenReturn(Optional.empty());

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.resetPassword(
                        "invalid-token",
                        "newPassword123"
                )
        );

        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(refreshTokenService);
    }

    @Test
    void changePasswordShouldUpdatePasswordAndRevokeTokens() {
        when(userRepository.findByUsername("testuser"))
                .thenReturn(Optional.of(user));

        when(user.getPasswordHash()).thenReturn("old-password");
        when(user.getId()).thenReturn(1L);

        when(passwordEncoder.matches(
                "oldPassword",
                "old-password"
        )).thenReturn(true);

        when(passwordEncoder.encode("newPassword"))
                .thenReturn("encoded-new-password");

        authService.changePassword(
                "testuser",
                "oldPassword",
                "newPassword"
        );

        verify(user).setPasswordHash("encoded-new-password");
        verify(userRepository).save(user);
        verify(refreshTokenService).revokeAllUserTokens(1L);
    }

    @Test
    void changePasswordShouldThrowWhenOldPasswordIsIncorrect() {
        when(userRepository.findByUsername("testuser"))
                .thenReturn(Optional.of(user));

        when(user.getPasswordHash()).thenReturn("old-password");

        when(passwordEncoder.matches(
                "wrongPassword",
                "old-password"
        )).thenReturn(false);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.changePassword(
                        "testuser",
                        "wrongPassword",
                        "newPassword"
                )
        );

        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(refreshTokenService);
    }

    @Test
    void isEmailVerifiedShouldReturnTrueForVerifiedUser() {
        when(userRepository.findByEmail("test@example.com"))
                .thenReturn(Optional.of(user));
        when(user.isEmailVerified()).thenReturn(true);

        assertEquals(
                true,
                authService.isEmailVerified("test@example.com")
        );
    }

    @Test
    void isEmailVerifiedShouldReturnFalseWhenUserDoesNotExist() {
        when(userRepository.findByEmail("missing@example.com"))
                .thenReturn(Optional.empty());

        assertFalse(
                authService.isEmailVerified("missing@example.com")
        );
    }

    private String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    rawToken.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }
}
