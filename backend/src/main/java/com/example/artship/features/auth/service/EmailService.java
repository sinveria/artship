package com.example.artship.features.auth.service;

import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

@Service
public class EmailService {

    private static final Logger logger = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${app.mail.from:}")
    private String fromEmail;

    @Value("${app.mail.verification-url}")
    private String verificationUrl;

    @Value("${app.mail.password-reset-url}")
    private String passwordResetUrl;

    @Value("${app.mail.verification-token-expiration-minutes:1440}")
    private long verificationTokenExpirationMinutes;

    @Value("${app.mail.password-reset-token-expiration-minutes:60}")
    private long passwordResetTokenExpirationMinutes;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = Objects.requireNonNull(mailSender);
    }

    public void sendVerificationEmail(String to, String username, String token) {
        String link = buildTokenUrl(verificationUrl, token);

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(requireFromEmail());
        message.setTo(to);
        message.setSubject("Подтверждение регистрации — ArtShip");
        message.setText(String.format(
                "Здравствуйте, %s!\n\n"
                + "Спасибо за регистрацию в ArtShip.\n\n"
                + "Для подтверждения адреса электронной почты перейдите по ссылке:\n"
                + "%s\n\n"
                + "Ссылка действительна в течение %d часов.\n\n"
                + "Если вы не регистрировались в ArtShip, просто проигнорируйте это письмо.\n\n"
                + "С уважением,\n"
                + "Команда ArtShip",
                username,
                link,
                Math.max(1, verificationTokenExpirationMinutes / 60)
        ));

        send(message, to, "verification");
    }

    public void sendPasswordResetEmail(String to, String username, String token) {
        String link = buildTokenUrl(passwordResetUrl, token);

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(requireFromEmail());
        message.setTo(to);
        message.setSubject("Восстановление пароля — ArtShip");
        message.setText(String.format(
                "Здравствуйте, %s!\n\n"
                + "Вы запросили восстановление пароля для своей учетной записи ArtShip.\n\n"
                + "Для установки нового пароля перейдите по ссылке:\n"
                + "%s\n\n"
                + "Ссылка действительна в течение %d минут.\n\n"
                + "Если вы не запрашивали восстановление пароля, просто проигнорируйте это письмо.\n\n"
                + "С уважением,\n"
                + "Команда ArtShip",
                username,
                link,
                passwordResetTokenExpirationMinutes
        ));

        send(message, to, "password reset");
    }

    private String buildTokenUrl(String baseUrl, String token) {
        if (baseUrl == null || baseUrl.isBlank()) {
            throw new IllegalStateException("Email URL is not configured");
        }

        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Email token must not be blank");
        }

        return UriComponentsBuilder
                .fromUriString(baseUrl)
                .queryParam("token", token)
                .build()
                .encode()
                .toUriString();
    }

    private String requireFromEmail() {
        if (fromEmail == null || fromEmail.isBlank()) {
            throw new IllegalStateException(
                    "Email sender address is not configured. Set MAIL_FROM or MAIL_USERNAME."
            );
        }

        return fromEmail;
    }

    private void send(SimpleMailMessage message, String recipient, String emailType) {
        try {
            mailSender.send(message);
            logger.info("{} email sent to {}", emailType, recipient);
        } catch (Exception exception) {
            logger.error(
                    "Failed to send {} email to {}",
                    emailType,
                    recipient,
                    exception
            );

            throw new IllegalStateException(
                    "Failed to send " + emailType + " email",
                    exception
            );
        }
    }
}
