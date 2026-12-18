package com.example.artship.features.auth.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.artship.entities.user.model.User;
import com.example.artship.features.auth.request.AuthRequest;
import com.example.artship.features.auth.response.AuthResponse;
import com.example.artship.features.auth.service.AuthService;
import com.example.artship.features.user.dto.UserDto;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @Valid @RequestBody AuthRequest authRequest
    ) {
        try {
            User user = authService.register(authRequest);

            Map<String, Object> response = new HashMap<>();
            response.put("message", "Registration successful. Please check your email to verify your account.");
            response.put("user", new UserDto(user));
            response.put("requiresEmailVerification", true);

            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (IllegalArgumentException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (IllegalStateException e) {
            return errorResponse(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Registration email could not be sent. Please try again later."
            );
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.INTERNAL_SERVER_ERROR, "Registration failed");
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @Valid @RequestBody AuthRequest authRequest,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        try {
            AuthResponse authResponse = authService.authenticate(
                    authRequest,
                    request,
                    response
            );

            return ResponseEntity.ok(authResponse);
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.UNAUTHORIZED, e.getMessage());
        }
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refreshToken(
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        try {
            AuthResponse authResponse = authService.refreshToken(
                    request,
                    response
            );

            return ResponseEntity.ok(authResponse);
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.UNAUTHORIZED, e.getMessage());
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        try {
            authService.logout(request, response);

            Map<String, String> result = new HashMap<>();
            result.put("message", "Logout successful");

            return ResponseEntity.ok(result);
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PostMapping("/logout-all")
    public ResponseEntity<?> logoutAll(
            @RequestParam Long userId
    ) {
        try {
            authService.logoutAll(userId);

            Map<String, String> result = new HashMap<>();
            result.put("message", "All refresh tokens revoked successfully");

            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return errorResponse(HttpStatus.NOT_FOUND, e.getMessage());
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @GetMapping("/verify-email")
    public ResponseEntity<?> verifyEmailFromLink(
            @RequestParam String token
    ) {
        return completeEmailVerification(token);
    }

    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(
            @RequestParam String token
    ) {
        return completeEmailVerification(token);
    }

    private ResponseEntity<?> completeEmailVerification(String token) {
        try {
            authService.verifyEmail(token);

            Map<String, String> result = new HashMap<>();
            result.put(
                    "message",
                    "Email successfully verified. You can now return to ArtShip and log in."
            );

            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<?> resendVerificationEmail(
            @RequestParam String email
    ) {
        try {
            authService.resendVerificationEmail(email);

            Map<String, String> result = new HashMap<>();
            result.put("message", "Verification email sent successfully");

            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(
            @RequestParam String email
    ) {
        try {
            authService.requestPasswordReset(email);

            Map<String, String> result = new HashMap<>();
            result.put(
                    "message",
                    "If an account with this email exists, password reset instructions have been sent."
            );

            return ResponseEntity.ok(result);
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(
            @RequestParam String token,
            @RequestParam String newPassword
    ) {
        try {
            authService.resetPassword(token, newPassword);

            Map<String, String> result = new HashMap<>();
            result.put("message", "Password successfully reset");

            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (RuntimeException e) {
            return errorResponse(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    private ResponseEntity<Map<String, String>> errorResponse(
            HttpStatus status,
            String message
    ) {
        Map<String, String> error = new HashMap<>();
        error.put(
                "error",
                message != null ? message : "Unexpected error"
        );

        return ResponseEntity.status(status).body(error);
    }
}
