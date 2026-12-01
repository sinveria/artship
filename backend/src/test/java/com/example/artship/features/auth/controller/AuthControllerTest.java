package com.example.artship.features.auth.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.example.artship.features.auth.service.AuthService;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock
    private AuthService authService;

    @InjectMocks
    private AuthController authController;

    @Test
    void verifyEmailShouldReturnSuccess() {
        ResponseEntity<?> response = authController.verifyEmail("valid-token");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(
                "Email successfully verified",
                ((Map<?, ?>) response.getBody()).get("message")
        );

        verify(authService).verifyEmail("valid-token");
        verifyNoMoreInteractions(authService);
    }

    @Test
    void verifyEmailShouldReturnBadRequestWhenTokenIsInvalid() {
        doThrow(new IllegalArgumentException("Invalid or expired token"))
                .when(authService).verifyEmail("invalid-token");

        ResponseEntity<?> response
                = authController.verifyEmail("invalid-token");

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                "Invalid or expired token",
                ((Map<?, ?>) response.getBody()).get("error")
        );

        verify(authService).verifyEmail("invalid-token");
        verifyNoMoreInteractions(authService);
    }

    @Test
    void resendVerificationEmailShouldReturnSuccess() {
        ResponseEntity<?> response
                = authController.resendVerificationEmail("user@example.com");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(
                "Verification email sent successfully",
                ((Map<?, ?>) response.getBody()).get("message")
        );

        verify(authService).resendVerificationEmail("user@example.com");
        verifyNoMoreInteractions(authService);
    }

    @Test
    void resendVerificationEmailShouldReturnBadRequestWhenServiceFails() {
        doThrow(new IllegalArgumentException("Email is already verified"))
                .when(authService)
                .resendVerificationEmail("user@example.com");

        ResponseEntity<?> response
                = authController.resendVerificationEmail("user@example.com");

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                "Email is already verified",
                ((Map<?, ?>) response.getBody()).get("error")
        );

        verify(authService).resendVerificationEmail("user@example.com");
        verifyNoMoreInteractions(authService);
    }

    @Test
    void forgotPasswordShouldReturnGenericSuccessMessage() {
        ResponseEntity<?> response
                = authController.forgotPassword("user@example.com");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(
                "If an account with this email exists, password reset instructions have been sent.",
                ((Map<?, ?>) response.getBody()).get("message")
        );

        verify(authService).requestPasswordReset("user@example.com");
        verifyNoMoreInteractions(authService);
    }

    @Test
    void forgotPasswordShouldReturnBadRequestWhenServiceFails() {
        doThrow(new RuntimeException("Mail service unavailable"))
                .when(authService)
                .requestPasswordReset("user@example.com");

        ResponseEntity<?> response
                = authController.forgotPassword("user@example.com");

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                "Mail service unavailable",
                ((Map<?, ?>) response.getBody()).get("error")
        );

        verify(authService).requestPasswordReset("user@example.com");
        verifyNoMoreInteractions(authService);
    }

    @Test
    void resetPasswordShouldReturnSuccess() {
        ResponseEntity<?> response
                = authController.resetPassword("valid-token", "NewPassword123!");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(
                "Password successfully reset",
                ((Map<?, ?>) response.getBody()).get("message")
        );

        verify(authService).resetPassword(
                "valid-token",
                "NewPassword123!"
        );
        verifyNoMoreInteractions(authService);
    }

    @Test
    void resetPasswordShouldReturnBadRequestWhenTokenIsInvalid() {
        doThrow(new IllegalArgumentException("Invalid or expired token"))
                .when(authService)
                .resetPassword("invalid-token", "NewPassword123!");

        ResponseEntity<?> response
                = authController.resetPassword(
                        "invalid-token",
                        "NewPassword123!"
                );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                "Invalid or expired token",
                ((Map<?, ?>) response.getBody()).get("error")
        );

        verify(authService).resetPassword(
                "invalid-token",
                "NewPassword123!"
        );
        verifyNoMoreInteractions(authService);
    }
}
