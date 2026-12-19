package com.example.artship.features.permission.service;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.collection.model.Collection;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

@Service
public class PermissionService {

    private final UserRepository userRepository;

    public PermissionService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User getCurrentUserOrNull() {
        Authentication authentication
                = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            return null;
        }

        return userRepository.findByUsername(authentication.getName())
                .orElse(null);
    }

    public boolean isCurrentUser(User user) {
        if (user == null || user.getId() == null) {
            return false;
        }

        User currentUser = getCurrentUserOrNull();
        return currentUser != null
                && currentUser.getId() != null
                && currentUser.getId().equals(user.getId());
    }

    public void checkArtViewAccess(Art art) {
        if (art == null) {
            throw new IllegalArgumentException("Работа не может быть пустой");
        }

        if (Boolean.TRUE.equals(art.getIsPublicFlag())) {
            return;
        }

        checkArtOwnership(art);
    }

    public void checkArtOwnership(Art art) {
        if (art == null) {
            throw new IllegalArgumentException("Работа не может быть пустой");
        }

        User currentUser = getCurrentUserOrNull();
        if (currentUser == null) {
            throw new AccessDeniedException("Необходимо авторизоваться");
        }

        if (art.getAuthor() == null
                || art.getAuthor().getId() == null
                || currentUser.getId() == null
                || !currentUser.getId().equals(art.getAuthor().getId())) {
            throw new AccessDeniedException(
                    "Недостаточно прав для доступа к этой работе"
            );
        }
    }

    public void checkCollectionViewAccess(Collection collection) {
        if (collection == null) {
            throw new IllegalArgumentException("Коллекция не может быть пустой");
        }

        if (Boolean.TRUE.equals(collection.getIsPublic())) {
            return;
        }

        checkCollectionOwnership(collection);
    }

    public void checkCollectionOwnership(Collection collection) {
        if (collection == null) {
            throw new IllegalArgumentException("Коллекция не может быть пустой");
        }

        User currentUser = getCurrentUserOrNull();
        if (currentUser == null) {
            throw new AccessDeniedException("Необходимо авторизоваться");
        }

        if (collection.getUser() == null
                || collection.getUser().getId() == null
                || currentUser.getId() == null
                || !currentUser.getId().equals(collection.getUser().getId())) {
            throw new AccessDeniedException(
                    "Недостаточно прав для доступа к этой коллекции"
            );
        }
    }
}
