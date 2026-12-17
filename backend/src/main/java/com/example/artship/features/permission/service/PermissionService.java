package com.example.artship.features.permission.service;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

@Service
public class PermissionService {

    private final UserRepository userRepository;

    public PermissionService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Проверяет право просмотра работы. Публичные работы доступны всем,
     * приватные — только пользователю, который является их владельцем.
     */
    public void checkArtViewAccess(Art art) {
        if (art == null) {
            throw new IllegalArgumentException("Работа не может быть пустой");
        }

        if (Boolean.TRUE.equals(art.getIsPublicFlag())) {
            return;
        }

        checkArtOwnership(art);
    }

    /**
     * Проверяет, что текущий авторизованный пользователь является владельцем
     * указанной работы. Проверка используется для изменения и удаления.
     */
    public void checkArtOwnership(Art art) {
        if (art == null) {
            throw new IllegalArgumentException("Работа не может быть пустой");
        }

        Authentication authentication
                = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            throw new AccessDeniedException("Необходимо авторизоваться");
        }

        User currentUser = userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new AccessDeniedException(
                        "Авторизованный пользователь не найден"
                ));

        if (art.getAuthor() == null
                || art.getAuthor().getId() == null
                || currentUser.getId() == null
                || !currentUser.getId().equals(art.getAuthor().getId())) {
            throw new AccessDeniedException(
                    "Недостаточно прав для доступа к этой работе"
            );
        }
    }
}
