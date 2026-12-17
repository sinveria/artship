package com.example.artship.features.auth.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.Mock;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class EmailServiceTest {

    @Mock
    private JavaMailSender mailSender;

    private EmailService emailService;

    @BeforeEach
    void setUp() {
        emailService = new EmailService(mailSender);

        ReflectionTestUtils.setField(
                emailService,
                "fromEmail",
                "noreply@artship.com"
        );

        ReflectionTestUtils.setField(
                emailService,
                "verificationUrl",
                "http://localhost:3000/verify-email"
        );

        ReflectionTestUtils.setField(
                emailService,
                "passwordResetUrl",
                "http://localhost:3000/reset-password"
        );

        ReflectionTestUtils.setField(
                emailService,
                "verificationTokenExpirationMinutes",
                1440L
        );

        ReflectionTestUtils.setField(
                emailService,
                "passwordResetTokenExpirationMinutes",
                60L
        );
    }

    @Test
    void sendVerificationEmailShouldSendCorrectMessage() {
        emailService.sendVerificationEmail(
                "user@example.com",
                "testuser",
                "verification-token"
        );

        ArgumentCaptor<SimpleMailMessage> captor
                = ArgumentCaptor.forClass(SimpleMailMessage.class);

        verify(mailSender).send(captor.capture());

        SimpleMailMessage message = captor.getValue();

        assertEquals("noreply@artship.com", message.getFrom());
        assertEquals("user@example.com", message.getTo()[0]);
        assertEquals(
                "Подтверждение регистрации — ArtShip",
                message.getSubject()
        );

        assertTrue(message.getText().contains("Здравствуйте, testuser!"));
        assertTrue(message.getText().contains(
                "http://localhost:3000/verify-email?token=verification-token"
        ));
        assertTrue(message.getText().contains("24 часов"));
    }

    @Test
    void sendPasswordResetEmailShouldSendCorrectMessage() {
        emailService.sendPasswordResetEmail(
                "user@example.com",
                "testuser",
                "reset-token"
        );

        ArgumentCaptor<SimpleMailMessage> captor
                = ArgumentCaptor.forClass(SimpleMailMessage.class);

        verify(mailSender).send(captor.capture());

        SimpleMailMessage message = captor.getValue();

        assertEquals("noreply@artship.com", message.getFrom());
        assertEquals("user@example.com", message.getTo()[0]);
        assertEquals(
                "Восстановление пароля — ArtShip",
                message.getSubject()
        );

        assertTrue(message.getText().contains("Здравствуйте, testuser!"));
        assertTrue(message.getText().contains(
                "http://localhost:3000/reset-password?token=reset-token"
        ));
        assertTrue(message.getText().contains("60 минут"));
    }

    @Test
    void sendVerificationEmailShouldEncodeTokenInUrl() {
        emailService.sendVerificationEmail(
                "user@example.com",
                "testuser",
                "token with spaces"
        );

        ArgumentCaptor<SimpleMailMessage> captor
                = ArgumentCaptor.forClass(SimpleMailMessage.class);

        verify(mailSender).send(captor.capture());

        assertTrue(captor.getValue().getText().contains(
                "token%20with%20spaces"
        ));
    }

    @Test
    void sendVerificationEmailShouldThrowWhenSenderIsNotConfigured() {
        ReflectionTestUtils.setField(emailService, "fromEmail", "");

        assertThrows(
                IllegalStateException.class,
                () -> emailService.sendVerificationEmail(
                        "user@example.com",
                        "testuser",
                        "token"
                )
        );

        verifyNoInteractions(mailSender);
    }

    @Test
    void sendPasswordResetEmailShouldThrowWhenSenderIsNotConfigured() {
        ReflectionTestUtils.setField(emailService, "fromEmail", null);

        assertThrows(
                IllegalStateException.class,
                () -> emailService.sendPasswordResetEmail(
                        "user@example.com",
                        "testuser",
                        "token"
                )
        );

        verifyNoInteractions(mailSender);
    }

    @Test
    void sendVerificationEmailShouldThrowWhenUrlIsNotConfigured() {
        ReflectionTestUtils.setField(emailService, "verificationUrl", " ");

        assertThrows(
                IllegalStateException.class,
                () -> emailService.sendVerificationEmail(
                        "user@example.com",
                        "testuser",
                        "token"
                )
        );

        verifyNoInteractions(mailSender);
    }

    @Test
    void sendPasswordResetEmailShouldThrowWhenUrlIsNotConfigured() {
        ReflectionTestUtils.setField(emailService, "passwordResetUrl", null);

        assertThrows(
                IllegalStateException.class,
                () -> emailService.sendPasswordResetEmail(
                        "user@example.com",
                        "testuser",
                        "token"
                )
        );

        verifyNoInteractions(mailSender);
    }

    @Test
    void sendVerificationEmailShouldThrowWhenTokenIsBlank() {
        assertThrows(
                IllegalArgumentException.class,
                () -> emailService.sendVerificationEmail(
                        "user@example.com",
                        "testuser",
                        " "
                )
        );

        verifyNoInteractions(mailSender);
    }

    @Test
    void sendPasswordResetEmailShouldThrowWhenTokenIsNull() {
        assertThrows(
                IllegalArgumentException.class,
                () -> emailService.sendPasswordResetEmail(
                        "user@example.com",
                        "testuser",
                        null
                )
        );

        verifyNoInteractions(mailSender);
    }

    @Test
    void sendVerificationEmailShouldWrapMailSenderException() {
        RuntimeException mailException
                = new RuntimeException("SMTP connection failed");

        doThrow(mailException)
                .when(mailSender)
                .send(any(SimpleMailMessage.class));

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> emailService.sendVerificationEmail(
                        "user@example.com",
                        "testuser",
                        "token"
                )
        );

        assertEquals(
                "Failed to send verification email",
                exception.getMessage()
        );
        assertEquals(mailException, exception.getCause());
    }

    @Test
    void sendPasswordResetEmailShouldWrapMailSenderException() {
        RuntimeException mailException
                = new RuntimeException("SMTP connection failed");

        doThrow(mailException)
                .when(mailSender)
                .send(any(SimpleMailMessage.class));

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> emailService.sendPasswordResetEmail(
                        "user@example.com",
                        "testuser",
                        "token"
                )
        );

        assertEquals(
                "Failed to send password reset email",
                exception.getMessage()
        );
        assertEquals(mailException, exception.getCause());
    }

    @Test
    void constructorShouldRejectNullMailSender() {
        assertThrows(
                NullPointerException.class,
                () -> new EmailService(null)
        );
    }
}
