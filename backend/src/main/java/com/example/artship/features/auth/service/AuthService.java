package com.example.artship.features.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Date;
import java.util.HexFormat;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.auth.model.RefreshToken;
import com.example.artship.features.auth.model.VerificationToken;
import com.example.artship.features.auth.model.VerificationToken.TokenType;
import com.example.artship.features.auth.repository.RefreshTokenRepository;
import com.example.artship.features.auth.repository.VerificationTokenRepository;
import com.example.artship.features.auth.request.AuthRequest;
import com.example.artship.features.auth.response.AuthResponse;
import com.example.artship.features.auth.security.JwtTokenUtil;
import com.example.artship.features.user.dto.UserDto;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Service
@Transactional
public class AuthService {

    private static final Logger logger
            = LoggerFactory.getLogger(AuthService.class);

    private static final String REFRESH_COOKIE_NAME = "refresh_token";
    private static final int REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

    private static final int TOKEN_BYTES = 32;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenUtil jwtTokenUtil;
    private final RefreshTokenService refreshTokenService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final VerificationTokenRepository verificationTokenRepository;
    private final EmailService emailService;

    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;

    @Value("${app.cookie.domain:}")
    private String cookieDomain;

    @Value("${app.mail.verification-token-expiration-minutes:1440}")
    private long verificationTokenExpirationMinutes;

    @Value("${app.mail.password-reset-token-expiration-minutes:60}")
    private long passwordResetTokenExpirationMinutes;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenUtil jwtTokenUtil,
            RefreshTokenService refreshTokenService,
            RefreshTokenRepository refreshTokenRepository,
            VerificationTokenRepository verificationTokenRepository,
            EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenUtil = jwtTokenUtil;
        this.refreshTokenService = refreshTokenService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.emailService = emailService;
    }

    public User register(AuthRequest authRequest) {
        if (userRepository.existsByUsername(authRequest.getUsername())) {
            throw new IllegalArgumentException(
                    "Username is already taken"
            );
        }

        if (userRepository.existsByEmail(authRequest.getEmail())) {
            throw new IllegalArgumentException(
                    "Email is already registered"
            );
        }

        User user = new User(
                authRequest.getUsername(),
                authRequest.getEmail(),
                passwordEncoder.encode(authRequest.getPassword())
        );

        user.setEmailVerified(false);

        User savedUser = userRepository.save(user);

        sendToken(
                savedUser,
                TokenType.EMAIL_VERIFICATION,
                verificationTokenExpirationMinutes
        );

        logger.info(
                "User registered: username={}, id={}",
                savedUser.getUsername(),
                savedUser.getId()
        );

        return savedUser;
    }

    public void verifyEmail(String rawToken) {
        VerificationToken token = findValidToken(
                rawToken,
                TokenType.EMAIL_VERIFICATION
        );

        User user = token.getUser();

        if (user.isEmailVerified()) {
            token.markAsUsed();
            throw new IllegalArgumentException(
                    "Email is already verified"
            );
        }

        user.setEmailVerified(true);
        userRepository.save(user);

        token.markAsUsed();
        verificationTokenRepository.save(token);

        logger.info(
                "Email successfully verified for userId={}",
                user.getId()
        );
    }

    public void resendVerificationEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User not found"
                ));

        if (user.isEmailVerified()) {
            throw new IllegalArgumentException(
                    "Email is already verified"
            );
        }

        verificationTokenRepository.deleteAllByUser_IdAndTokenType(
                user.getId(),
                TokenType.EMAIL_VERIFICATION
        );

        sendToken(
                user,
                TokenType.EMAIL_VERIFICATION,
                verificationTokenExpirationMinutes
        );

        logger.info(
                "Verification email resent for userId={}",
                user.getId()
        );
    }

    public void requestPasswordReset(String email) {
        Optional<User> optionalUser = userRepository.findByEmail(email);

        if (optionalUser.isEmpty()) {
            return;
        }

        User user = optionalUser.get();

        verificationTokenRepository.deleteAllByUser_IdAndTokenType(
                user.getId(),
                TokenType.PASSWORD_RESET
        );

        sendToken(
                user,
                TokenType.PASSWORD_RESET,
                passwordResetTokenExpirationMinutes
        );

        logger.info(
                "Password reset requested for userId={}",
                user.getId()
        );
    }

    public void resetPassword(String rawToken, String newPassword) {
        if (newPassword == null || newPassword.isBlank()) {
            throw new IllegalArgumentException(
                    "New password must not be blank"
            );
        }

        VerificationToken token = findValidToken(
                rawToken,
                TokenType.PASSWORD_RESET
        );

        User user = token.getUser();

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        token.markAsUsed();
        verificationTokenRepository.save(token);

        refreshTokenService.revokeAllUserTokens(user.getId());

        logger.info(
                "Password successfully reset for userId={}",
                user.getId()
        );
    }

    private void sendToken(
            User user,
            TokenType tokenType,
            long expirationMinutes
    ) {
        String rawToken = generateRawToken();
        String tokenHash = hashToken(rawToken);

        LocalDateTime expiryDate = LocalDateTime.now()
                .plusMinutes(expirationMinutes);

        VerificationToken verificationToken = new VerificationToken(
                tokenHash,
                user,
                tokenType,
                expiryDate
        );

        verificationTokenRepository.save(verificationToken);

        if (tokenType == TokenType.EMAIL_VERIFICATION) {
            emailService.sendVerificationEmail(
                    user.getEmail(),
                    user.getUsername(),
                    rawToken
            );
        } else if (tokenType == TokenType.PASSWORD_RESET) {
            emailService.sendPasswordResetEmail(
                    user.getEmail(),
                    user.getUsername(),
                    rawToken
            );
        }
    }

    private VerificationToken findValidToken(
            String rawToken,
            TokenType tokenType
    ) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException(
                    "Token must not be blank"
            );
        }

        String tokenHash = hashToken(rawToken);

        VerificationToken token = verificationTokenRepository
                .findByTokenHashAndTokenTypeAndUsedFalse(
                        tokenHash,
                        tokenType
                )
                .orElseThrow(() -> new IllegalArgumentException(
                        "Invalid or expired token"
                ));

        if (!token.isValid()) {
            throw new IllegalArgumentException(
                    "Invalid or expired token"
            );
        }

        return token;
    }

    private String generateRawToken() {
        byte[] randomBytes = new byte[TOKEN_BYTES];
        SECURE_RANDOM.nextBytes(randomBytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(randomBytes);
    }

    private String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    rawToken.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "SHA-256 algorithm is not available",
                    exception
            );
        }
    }

    public AuthResponse authenticate(
            AuthRequest authRequest,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        User user = findByUsernameOrEmail(authRequest.getUsername())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Invalid username or password"
                ));

        if (!passwordEncoder.matches(
                authRequest.getPassword(),
                user.getPasswordHash()
        )) {
            throw new IllegalArgumentException(
                    "Invalid username or password"
            );
        }

        if (!user.isEmailVerified()) {
            throw new IllegalArgumentException(
                    "Email not verified. Please verify your email before logging in."
            );
        }

        String accessToken = jwtTokenUtil.generateAccessToken(user);

        Date expiration
                = jwtTokenUtil.getExpirationDateFromToken(accessToken);

        long expiresIn = expiration.getTime()
                - System.currentTimeMillis();

        String userAgent = request.getHeader("User-Agent");

        String deviceInfo = userAgent == null
                ? "Unknown"
                : userAgent.substring(
                        0,
                        Math.min(userAgent.length(), 500)
                );

        RefreshToken refreshToken
                = refreshTokenService.createRefreshToken(
                        user,
                        deviceInfo,
                        request.getRemoteAddr(),
                        userAgent
                );

        setRefreshTokenCookie(
                response,
                refreshToken.getTokenHash()
        );

        logger.info(
                "User authenticated successfully: username={}",
                user.getUsername()
        );

        return new AuthResponse(
                accessToken,
                null,
                expiresIn,
                new UserDto(user)
        );
    }

    public AuthResponse refreshToken(
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String rawToken = extractRefreshTokenFromCookies(request);

        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException(
                    "Refresh token is missing"
            );
        }

        RefreshToken storedToken = refreshTokenService.findByToken(rawToken)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Invalid refresh token"
                ));

        if (!refreshTokenService.verifyToken(rawToken)) {
            clearRefreshTokenCookie(response);

            throw new IllegalArgumentException(
                    "Refresh token is expired or revoked"
            );
        }

        User user = storedToken.getUser();

        if (!user.isEmailVerified()) {
            clearRefreshTokenCookie(response);

            throw new IllegalArgumentException(
                    "Email not verified"
            );
        }

        String accessToken = jwtTokenUtil.generateAccessToken(user);

        Date expiration
                = jwtTokenUtil.getExpirationDateFromToken(accessToken);

        long expiresIn = expiration.getTime()
                - System.currentTimeMillis();

        return new AuthResponse(
                accessToken,
                null,
                expiresIn,
                new UserDto(user)
        );
    }

    public void logout(
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        if (request != null) {
            String rawToken = extractRefreshTokenFromCookies(request);

            if (rawToken != null && !rawToken.isBlank()) {
                refreshTokenService.revokeToken(rawToken);
            }
        }

        clearRefreshTokenCookie(response);

        logger.info("User logged out");
    }

    public void logoutAll(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new IllegalArgumentException("User not found");
        }

        refreshTokenService.revokeAllUserTokens(userId);

        logger.info(
                "All refresh tokens revoked for userId={}",
                userId
        );
    }

    @Transactional(readOnly = true)
    public Optional<User> findByUsernameOrEmail(String identifier) {
        return userRepository.findByUsername(identifier)
                .or(() -> userRepository.findByEmail(identifier));
    }

    @Transactional(readOnly = true)
    public boolean isEmailVerified(String email) {
        return userRepository.findByEmail(email)
                .map(User::isEmailVerified)
                .orElse(false);
    }

    @Transactional(readOnly = true)
    public boolean checkPassword(
            String username,
            String password
    ) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User not found"
                ));

        return passwordEncoder.matches(
                password,
                user.getPasswordHash()
        );
    }

    public void changePassword(
            String username,
            String oldPassword,
            String newPassword
    ) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User not found"
                ));

        if (!passwordEncoder.matches(
                oldPassword,
                user.getPasswordHash()
        )) {
            throw new IllegalArgumentException(
                    "Invalid old password"
            );
        }

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        refreshTokenService.revokeAllUserTokens(user.getId());

        logger.info(
                "Password changed for user={}",
                username
        );
    }

    @Transactional(readOnly = true)
    public boolean canAuthenticate(
            String username,
            String password
    ) {
        return findByUsernameOrEmail(username)
                .filter(User::isEmailVerified)
                .filter(user -> passwordEncoder.matches(
                        password,
                        user.getPasswordHash()
                ))
                .isPresent();
    }

    private void setRefreshTokenCookie(
            HttpServletResponse response,
            String refreshToken
    ) {
        String cookieValue = REFRESH_COOKIE_NAME + "=" + refreshToken
                + "; Path=/"
                + "; HttpOnly"
                + "; Max-Age=" + REFRESH_COOKIE_MAX_AGE
                + "; SameSite=Lax";

        if (cookieSecure) {
            cookieValue += "; Secure";
        }

        if (cookieDomain != null && !cookieDomain.isBlank()) {
            cookieValue += "; Domain=" + cookieDomain;
        }

        response.addHeader("Set-Cookie", cookieValue);
    }

    private void clearRefreshTokenCookie(
            HttpServletResponse response
    ) {
        String cookieValue = REFRESH_COOKIE_NAME
                + "=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax";

        if (cookieSecure) {
            cookieValue += "; Secure";
        }

        if (cookieDomain != null && !cookieDomain.isBlank()) {
            cookieValue += "; Domain=" + cookieDomain;
        }

        response.addHeader("Set-Cookie", cookieValue);
    }

    private String extractRefreshTokenFromCookies(
            HttpServletRequest request
    ) {
        if (request == null) {
            return null;
        }

        Cookie[] cookies = request.getCookies();

        if (cookies == null) {
            return null;
        }

        for (Cookie cookie : cookies) {
            if (REFRESH_COOKIE_NAME.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }

        return null;
    }
}
