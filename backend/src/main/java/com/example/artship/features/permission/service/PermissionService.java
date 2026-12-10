package com.example.artship.features.permission.service;

import org.springframework.security.access.AccessDeniedException;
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
     * Проверяет, что текущий авторизованный пользователь является владельцем
     * указанной работы.
     *
     * @param art работа, для которой проверяются права
     * @throws AccessDeniedException если пользователь не является владельцем
     */
    public void checkArtOwnership(Art art) {
        if (art == null) {
            throw new IllegalArgumentException(
                    "Работа не может быть пустой"
            );
        }

        Authentication authentication
                = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null) {
            throw new AccessDeniedException(
                    "Необходимо авторизоваться"
            );
        }

        String username = authentication.getName();

        User currentUser = userRepository.findByUsername(username)
                .orElseThrow(() -> new AccessDeniedException(
                        "Авторизованный пользователь не найден"
                ));

        if (art.getAuthor() == null
                || art.getAuthor().getId() == null
                || currentUser.getId() == null
                || !currentUser.getId().equals(art.getAuthor().getId())) {
            throw new AccessDeniedException(
                    "Недостаточно прав для изменения этой работы"
            );
        }
    }
}
