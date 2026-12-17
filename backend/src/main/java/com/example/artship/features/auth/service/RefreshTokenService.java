package com.example.artship.features.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.artship.entities.user.model.User;
import com.example.artship.features.auth.model.RefreshToken;
import com.example.artship.features.auth.repository.RefreshTokenRepository;

@Service
@Transactional
public class RefreshTokenService {

    private static final Logger logger
            = LoggerFactory.getLogger(RefreshTokenService.class);

    private static final SecureRandom secureRandom = new SecureRandom();

    private static final Base64.Encoder base64Encoder
            = Base64.getUrlEncoder().withoutPadding();

    private final RefreshTokenRepository refreshTokenRepository;

    public RefreshTokenService(RefreshTokenRepository refreshTokenRepository) {
        this.refreshTokenRepository = refreshTokenRepository;
    }

    public String generateSecureRandomToken() {
        byte[] randomBytes = new byte[64];
        secureRandom.nextBytes(randomBytes);
        return base64Encoder.encodeToString(randomBytes);
    }

    public String hashWithSHA256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return bytesToHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException(
                    "Error hashing token with SHA-256", e
            );
        }
    }

    private String bytesToHex(byte[] bytes) {
        StringBuilder hexString = new StringBuilder();

        for (byte b : bytes) {
            String hex = Integer.toHexString(0xff & b);

            if (hex.length() == 1) {
                hexString.append('0');
            }

            hexString.append(hex);
        }

        return hexString.toString();
    }

    public RefreshToken createRefreshToken(
            User user,
            String deviceInfo,
            String ipAddress,
            String userAgent
    ) {
        String rawToken = generateSecureRandomToken();
        String tokenHash = hashWithSHA256(rawToken);

        if (refreshTokenRepository.existsByTokenHash(tokenHash)) {
            throw new IllegalStateException("Token hash collision detected");
        }

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setTokenHash(tokenHash);
        refreshToken.setUser(user);
        refreshToken.setExpiryDate(LocalDateTime.now().plusDays(30));
        refreshToken.setDeviceInfo(deviceInfo);
        refreshToken.setIpAddress(ipAddress);
        refreshToken.setUserAgent(userAgent);
        refreshToken.setRevoked(false);

        refreshTokenRepository.save(refreshToken);

        // Возвращаем клиенту исходный токен, не сохраняя его в базе данных.
        RefreshToken result = new RefreshToken();
        result.setId(refreshToken.getId());
        result.setTokenHash(rawToken);
        result.setUser(refreshToken.getUser());
        result.setExpiryDate(refreshToken.getExpiryDate());
        result.setIssuedAt(refreshToken.getIssuedAt());
        result.setDeviceInfo(refreshToken.getDeviceInfo());
        result.setIpAddress(refreshToken.getIpAddress());
        result.setUserAgent(refreshToken.getUserAgent());
        result.setRevoked(refreshToken.isRevoked());

        return result;
    }

    public Optional<RefreshToken> findByToken(String token) {
        String tokenHash = hashWithSHA256(token);
        return refreshTokenRepository.findByTokenHash(tokenHash);
    }

    public boolean verifyToken(String token) {
        String tokenHash = hashWithSHA256(token);

        return refreshTokenRepository.findByTokenHash(tokenHash)
                .map(RefreshToken::isValid)
                .orElse(false);
    }

    public void revokeToken(String token) {
        String tokenHash = hashWithSHA256(token);

        refreshTokenRepository.findByTokenHash(tokenHash)
                .ifPresent(refreshToken -> {
                    refreshToken.setRevoked(true);
                    refreshTokenRepository.save(refreshToken);
                });
    }

    public void revokeAllUserTokens(Long userId) {
        refreshTokenRepository.deleteByUserId(userId);
    }

    public void revokeUserTokensExcept(Long userId, String exceptToken) {
        String exceptTokenHash = hashWithSHA256(exceptToken);

        refreshTokenRepository.findByUserId(userId).forEach(token -> {
            if (!token.getTokenHash().equals(exceptTokenHash)) {
                token.setRevoked(true);
            }
        });
    }

    @Scheduled(cron = "0 0 2 * * ?")
    public void cleanupExpiredTokens() {
        refreshTokenRepository.deleteExpiredTokens(LocalDateTime.now());
        logger.info("Expired refresh tokens cleaned up");
    }

    @Transactional(readOnly = true)
    public List<RefreshToken> getUserActiveTokens(Long userId) {
        return refreshTokenRepository.findByUserIdAndRevokedFalse(userId);
    }

    public boolean tokenExists(String token) {
        String tokenHash = hashWithSHA256(token);
        return refreshTokenRepository.existsByTokenHash(tokenHash);
    }

    public void updateTokenDeviceInfo(
            String token,
            String deviceInfo,
            String ipAddress,
            String userAgent
    ) {
        String tokenHash = hashWithSHA256(token);

        refreshTokenRepository.findByTokenHash(tokenHash)
                .ifPresent(refreshToken -> {
                    if (deviceInfo != null) {
                        refreshToken.setDeviceInfo(deviceInfo);
                    }

                    if (ipAddress != null) {
                        refreshToken.setIpAddress(ipAddress);
                    }

                    if (userAgent != null) {
                        refreshToken.setUserAgent(userAgent);
                    }

                    refreshTokenRepository.save(refreshToken);
                });
    }

    public void extendTokenExpiry(String token, int additionalDays) {
        String tokenHash = hashWithSHA256(token);

        refreshTokenRepository.findByTokenHash(tokenHash)
                .ifPresent(refreshToken -> {
                    if (refreshToken.isValid()) {
                        refreshToken.setExpiryDate(
                                refreshToken.getExpiryDate()
                                        .plusDays(additionalDays)
                        );

                        refreshTokenRepository.save(refreshToken);
                    }
                });
    }

    @Transactional(readOnly = true)
    public Optional<RefreshToken> getTokenInfo(String token) {
        String tokenHash = hashWithSHA256(token);
        return refreshTokenRepository.findByTokenHash(tokenHash);
    }

    public void logTokenInfo(String token) {
        String tokenHash = hashWithSHA256(token);

        logger.debug(
                "Token info - Raw length: {}, Hash: {}...",
                token.length(),
                tokenHash.substring(0, Math.min(20, tokenHash.length()))
        );
    }
}
