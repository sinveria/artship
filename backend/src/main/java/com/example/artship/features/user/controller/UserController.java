package com.example.artship.features.user.controller;

import java.security.Principal;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.artship.entities.user.model.User;
import com.example.artship.features.user.dto.UpdateProfileRequest;
import com.example.artship.features.user.dto.UserDto;
import com.example.artship.features.user.mapper.UserMapper;
import com.example.artship.features.user.service.UserService;
import com.example.artship.features.user.service.AccountDeletionService;
import com.example.artship.features.auth.security.CustomUserDetails;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final UserMapper userMapper;
    private final AccountDeletionService accountDeletionService;

    public UserController(
            UserService userService,
            UserMapper userMapper,
            AccountDeletionService accountDeletionService
    ) {
        this.userService = userService;
        this.userMapper = userMapper;
        this.accountDeletionService = accountDeletionService;
    }

    @DeleteMapping("/me")
    public ResponseEntity<Void> deleteCurrentAccount(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        accountDeletionService.deleteAccount(currentUser.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    public ResponseEntity<Page<UserDto>> getAllUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        if (!isValidPagination(page, size)) {
            return ResponseEntity.badRequest().build();
        }

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by("createdAt").descending()
        );

        Page<UserDto> users = userService.findPublicUsers(pageable)
                .map(this::toPublicDto);

        return ResponseEntity.ok(users);
    }

    @GetMapping("/public/{id}")
    public ResponseEntity<UserDto> getPublicUser(
            @PathVariable Long id
    ) {
        Optional<User> userOptional = userService.findById(id);

        if (userOptional.isEmpty()
                || !Boolean.TRUE.equals(userOptional.get().getIsPublic())) {
            return ResponseEntity.notFound().build();
        }

        return ResponseEntity.ok(toPublicDto(userOptional.get()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserDto> getUserById(
            @PathVariable Long id,
            Principal principal
    ) {
        Optional<User> userOptional = userService.findById(id);

        if (userOptional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        User user = userOptional.get();
        boolean isOwner = principal != null
                && principal.getName() != null
                && principal.getName().equals(user.getUsername());

        if (!Boolean.TRUE.equals(user.getIsPublic()) && !isOwner) {
            return ResponseEntity.ok(toPrivateProfileDto(user));
        }

        return ResponseEntity.ok(toPublicDto(user));
    }

    @GetMapping("/username/{username}")
    public ResponseEntity<UserDto> getUserByUsername(
            @PathVariable String username,
            Principal principal
    ) {
        Optional<User> userOptional = userService.findByUsername(username);

        if (userOptional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        User user = userOptional.get();
        boolean isOwner = principal != null
                && principal.getName() != null
                && principal.getName().equals(user.getUsername());

        if (!Boolean.TRUE.equals(user.getIsPublic()) && !isOwner) {
            return ResponseEntity.ok(toPrivateProfileDto(user));
        }

        return ResponseEntity.ok(toPublicDto(user));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<UserDto>> searchUsers(
            @RequestParam String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        if (!isValidPagination(page, size)
                || query == null
                || query.isBlank()) {
            return ResponseEntity.badRequest().build();
        }

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by("createdAt").descending()
        );

        Page<UserDto> users = userService
                .searchByUsername(query.trim(), pageable)
                .map(this::toPublicDto);

        return ResponseEntity.ok(users);
    }

    @PutMapping("/me")
    public ResponseEntity<UserDto> updateMyProfile(
            Principal principal,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        User updatedUser = userService.updateProfile(
                principal.getName(),
                request
        );

        return ResponseEntity.ok(userMapper.toDto(updatedUser));
    }

    private UserDto toPublicDto(User user) {
        UserDto dto = userMapper.toDto(user);
        dto.setEmail(null);
        return dto;
    }

    /**
     * Returns only the minimum identity and privacy fields needed to render
     * the private-profile state. Profile content and personal data are omitted.
     */
    private UserDto toPrivateProfileDto(User user) {
        UserDto dto = new UserDto();
        dto.setId(user.getId());
        dto.setUsername(user.getUsername());
        dto.setIsPublic(false);
        return dto;
    }

    private boolean isValidPagination(int page, int size) {
        return page >= 0 && size >= 1 && size <= 100;
    }
}
