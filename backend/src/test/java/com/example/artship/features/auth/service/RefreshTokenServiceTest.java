package com.example.artship.features.auth.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.artship.entities.user.model.User;
import com.example.artship.features.auth.model.RefreshToken;
import com.example.artship.features.auth.repository.RefreshTokenRepository;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private User user;

    @InjectMocks
    private RefreshTokenService refreshTokenService;

    private RefreshToken validToken;

    @BeforeEach
    void setUp() {
        validToken = new RefreshToken();
        validToken.setTokenHash(refreshTokenService.hashWithSHA256("valid-token"));
        validToken.setUser(user);
        validToken.setExpiryDate(LocalDateTime.now().plusDays(10));
        validToken.setRevoked(false);
    }

    @Test
    void generateSecureRandomTokenShouldReturnNonBlankToken() {
        String token = refreshTokenService.generateSecureRandomToken();

        assertNotNull(token);
        assertFalse(token.isBlank());
        assertTrue(token.matches("[A-Za-z0-9_-]+"));
    }

    @Test
    void generateSecureRandomTokenShouldGenerateDifferentTokens() {
        String firstToken = refreshTokenService.generateSecureRandomToken();
        String secondToken = refreshTokenService.generateSecureRandomToken();

        assertNotEquals(firstToken, secondToken);
    }

    @Test
    void hashWithSHA256ShouldReturn64CharacterHexString() {
        String hash = refreshTokenService.hashWithSHA256("test-token");

        assertNotNull(hash);
        assertEquals(64, hash.length());
        assertTrue(hash.matches("[0-9a-f]{64}"));
    }

    @Test
    void hashWithSHA256ShouldReturnSameHashForSameInput() {
        String firstHash = refreshTokenService.hashWithSHA256("test-token");
        String secondHash = refreshTokenService.hashWithSHA256("test-token");

        assertEquals(firstHash, secondHash);
    }

    @Test
    void hashWithSHA256ShouldReturnDifferentHashesForDifferentInputs() {
        String firstHash = refreshTokenService.hashWithSHA256("first-token");
        String secondHash = refreshTokenService.hashWithSHA256("second-token");

        assertNotEquals(firstHash, secondHash);
    }

    @Test
    void createRefreshTokenShouldSaveHashedTokenAndReturnRawToken() {
        when(refreshTokenRepository.existsByTokenHash(anyString()))
                .thenReturn(false);

        when(refreshTokenRepository.save(any(RefreshToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        LocalDateTime beforeCreation = LocalDateTime.now();

        RefreshToken result = refreshTokenService.createRefreshToken(
                user,
                "Desktop",
                "127.0.0.1",
                "Test User Agent"
        );

        ArgumentCaptor<RefreshToken> captor
                = ArgumentCaptor.forClass(RefreshToken.class);

        verify(refreshTokenRepository).save(captor.capture());

        RefreshToken savedToken = captor.getValue();

        assertNotNull(result);
        assertNotNull(result.getTokenHash());
        assertFalse(result.getTokenHash().isBlank());

        assertNotEquals(
                result.getTokenHash(),
                savedToken.getTokenHash()
        );

        assertEquals(
                refreshTokenService.hashWithSHA256(result.getTokenHash()),
                savedToken.getTokenHash()
        );

        assertSame(user, savedToken.getUser());
        assertEquals("Desktop", savedToken.getDeviceInfo());
        assertEquals("127.0.0.1", savedToken.getIpAddress());
        assertEquals("Test User Agent", savedToken.getUserAgent());
        assertFalse(savedToken.isRevoked());

        assertNotNull(savedToken.getExpiryDate());
        assertFalse(savedToken.getExpiryDate().isBefore(
                beforeCreation.plusDays(30)
        ));
    }

    @Test
    void createRefreshTokenShouldThrowWhenHashCollisionDetected() {
        when(refreshTokenRepository.existsByTokenHash(anyString()))
                .thenReturn(true);

        assertThrows(
                IllegalStateException.class,
                () -> refreshTokenService.createRefreshToken(
                        user,
                        "Desktop",
                        "127.0.0.1",
                        "Test User Agent"
                )
        );

        verify(refreshTokenRepository, never())
                .save(any(RefreshToken.class));
    }

    @Test
    void findByTokenShouldReturnTokenWhenItExists() {
        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        Optional<RefreshToken> result
                = refreshTokenService.findByToken("valid-token");

        assertTrue(result.isPresent());
        assertSame(validToken, result.get());
    }

    @Test
    void findByTokenShouldReturnEmptyWhenTokenDoesNotExist() {
        when(refreshTokenRepository.findByTokenHash(anyString()))
                .thenReturn(Optional.empty());

        Optional<RefreshToken> result
                = refreshTokenService.findByToken("unknown-token");

        assertTrue(result.isEmpty());
    }

    @Test
    void verifyTokenShouldReturnTrueForValidToken() {
        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        assertTrue(refreshTokenService.verifyToken("valid-token"));
    }

    @Test
    void verifyTokenShouldReturnFalseWhenTokenDoesNotExist() {
        when(refreshTokenRepository.findByTokenHash(anyString()))
                .thenReturn(Optional.empty());

        assertFalse(refreshTokenService.verifyToken("unknown-token"));
    }

    @Test
    void verifyTokenShouldReturnFalseForRevokedToken() {
        validToken.setRevoked(true);

        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        assertFalse(refreshTokenService.verifyToken("valid-token"));
    }

    @Test
    void verifyTokenShouldReturnFalseForExpiredToken() {
        validToken.setExpiryDate(LocalDateTime.now().minusDays(1));

        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        assertFalse(refreshTokenService.verifyToken("valid-token"));
    }

    @Test
    void revokeTokenShouldMarkTokenAsRevokedAndSaveIt() {
        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        refreshTokenService.revokeToken("valid-token");

        assertTrue(validToken.isRevoked());

        verify(refreshTokenRepository).save(validToken);
    }

    @Test
    void revokeTokenShouldDoNothingWhenTokenDoesNotExist() {
        when(refreshTokenRepository.findByTokenHash(anyString()))
                .thenReturn(Optional.empty());

        assertDoesNotThrow(
                () -> refreshTokenService.revokeToken("unknown-token")
        );

        verify(refreshTokenRepository, never())
                .save(any(RefreshToken.class));
    }

    @Test
    void revokeAllUserTokensShouldDeleteTokensByUserId() {
        refreshTokenService.revokeAllUserTokens(1L);

        verify(refreshTokenRepository).deleteByUserId(1L);
    }

    @Test
    void revokeUserTokensExceptShouldRevokeAllOtherTokens() {
        String exceptToken = "keep-this-token";
        String exceptTokenHash
                = refreshTokenService.hashWithSHA256(exceptToken);

        RefreshToken tokenToKeep = new RefreshToken();
        tokenToKeep.setTokenHash(exceptTokenHash);
        tokenToKeep.setRevoked(false);

        RefreshToken tokenToRevoke = new RefreshToken();
        tokenToRevoke.setTokenHash(
                refreshTokenService.hashWithSHA256("revoke-this-token")
        );
        tokenToRevoke.setRevoked(false);

        when(refreshTokenRepository.findByUserId(1L))
                .thenReturn(List.of(tokenToKeep, tokenToRevoke));

        refreshTokenService.revokeUserTokensExcept(1L, exceptToken);

        assertFalse(tokenToKeep.isRevoked());
        assertTrue(tokenToRevoke.isRevoked());

        verify(refreshTokenRepository).findByUserId(1L);
    }

    @Test
    void cleanupExpiredTokensShouldDeleteExpiredTokens() {
        refreshTokenService.cleanupExpiredTokens();

        verify(refreshTokenRepository)
                .deleteExpiredTokens(any(LocalDateTime.class));
    }

    @Test
    void getUserActiveTokensShouldReturnActiveTokens() {
        List<RefreshToken> tokens = List.of(validToken);

        when(refreshTokenRepository.findByUserIdAndRevokedFalse(1L))
                .thenReturn(tokens);

        List<RefreshToken> result
                = refreshTokenService.getUserActiveTokens(1L);

        assertEquals(tokens, result);

        verify(refreshTokenRepository)
                .findByUserIdAndRevokedFalse(1L);
    }

    @Test
    void tokenExistsShouldReturnTrueWhenTokenExists() {
        when(refreshTokenRepository.existsByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(true);

        assertTrue(refreshTokenService.tokenExists("valid-token"));
    }

    @Test
    void tokenExistsShouldReturnFalseWhenTokenDoesNotExist() {
        when(refreshTokenRepository.existsByTokenHash(anyString()))
                .thenReturn(false);

        assertFalse(refreshTokenService.tokenExists("unknown-token"));
    }

    @Test
    void updateTokenDeviceInfoShouldUpdateAllProvidedFields() {
        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        refreshTokenService.updateTokenDeviceInfo(
                "valid-token",
                "Mobile",
                "192.168.1.1",
                "Updated User Agent"
        );

        assertEquals("Mobile", validToken.getDeviceInfo());
        assertEquals("192.168.1.1", validToken.getIpAddress());
        assertEquals("Updated User Agent", validToken.getUserAgent());

        verify(refreshTokenRepository).save(validToken);
    }

    @Test
    void updateTokenDeviceInfoShouldKeepFieldsWhenNewValuesAreNull() {
        validToken.setDeviceInfo("Desktop");
        validToken.setIpAddress("127.0.0.1");
        validToken.setUserAgent("Original User Agent");

        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        refreshTokenService.updateTokenDeviceInfo(
                "valid-token",
                null,
                null,
                null
        );

        assertEquals("Desktop", validToken.getDeviceInfo());
        assertEquals("127.0.0.1", validToken.getIpAddress());
        assertEquals("Original User Agent", validToken.getUserAgent());

        verify(refreshTokenRepository).save(validToken);
    }

    @Test
    void updateTokenDeviceInfoShouldDoNothingWhenTokenDoesNotExist() {
        when(refreshTokenRepository.findByTokenHash(anyString()))
                .thenReturn(Optional.empty());

        assertDoesNotThrow(()
                -> refreshTokenService.updateTokenDeviceInfo(
                        "unknown-token",
                        "Mobile",
                        "127.0.0.1",
                        "User Agent"
                )
        );

        verify(refreshTokenRepository, never())
                .save(any(RefreshToken.class));
    }

    @Test
    void extendTokenExpiryShouldExtendValidToken() {
        LocalDateTime originalExpiry
                = validToken.getExpiryDate();

        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        refreshTokenService.extendTokenExpiry("valid-token", 5);

        assertEquals(
                originalExpiry.plusDays(5),
                validToken.getExpiryDate()
        );

        verify(refreshTokenRepository).save(validToken);
    }

    @Test
    void extendTokenExpiryShouldNotExtendRevokedToken() {
        validToken.setRevoked(true);
        LocalDateTime originalExpiry = validToken.getExpiryDate();

        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        refreshTokenService.extendTokenExpiry("valid-token", 5);

        assertEquals(originalExpiry, validToken.getExpiryDate());

        verify(refreshTokenRepository, never())
                .save(any(RefreshToken.class));
    }

    @Test
    void extendTokenExpiryShouldDoNothingWhenTokenDoesNotExist() {
        when(refreshTokenRepository.findByTokenHash(anyString()))
                .thenReturn(Optional.empty());

        assertDoesNotThrow(
                () -> refreshTokenService.extendTokenExpiry(
                        "unknown-token",
                        5
                )
        );

        verify(refreshTokenRepository, never())
                .save(any(RefreshToken.class));
    }

    @Test
    void getTokenInfoShouldReturnTokenWhenItExists() {
        when(refreshTokenRepository.findByTokenHash(
                refreshTokenService.hashWithSHA256("valid-token")
        )).thenReturn(Optional.of(validToken));

        Optional<RefreshToken> result
                = refreshTokenService.getTokenInfo("valid-token");

        assertTrue(result.isPresent());
        assertSame(validToken, result.get());
    }

    @Test
    void getTokenInfoShouldReturnEmptyWhenTokenDoesNotExist() {
        when(refreshTokenRepository.findByTokenHash(anyString()))
                .thenReturn(Optional.empty());

        Optional<RefreshToken> result
                = refreshTokenService.getTokenInfo("unknown-token");

        assertTrue(result.isEmpty());
    }

    @Test
    void logTokenInfoShouldNotThrowException() {
        assertDoesNotThrow(
                () -> refreshTokenService.logTokenInfo("valid-token")
        );
    }
}
