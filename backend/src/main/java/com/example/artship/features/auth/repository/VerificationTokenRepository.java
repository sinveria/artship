package com.example.artship.features.auth.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.example.artship.features.auth.model.VerificationToken;
import com.example.artship.features.auth.model.VerificationToken.TokenType;

@Repository
public interface VerificationTokenRepository extends JpaRepository<VerificationToken, Long> {

    Optional<VerificationToken> findByTokenHashAndTokenTypeAndUsedFalse(
            String tokenHash,
            TokenType tokenType
    );

    Optional<VerificationToken> findByTokenHash(String tokenHash);

    List<VerificationToken> findAllByUser_IdAndTokenTypeAndUsedFalse(
            Long userId,
            TokenType tokenType
    );

    @Transactional
    void deleteAllByUser_IdAndTokenType(Long userId, TokenType tokenType);

    @Transactional
    void deleteAllByUser_Id(Long userId);

    @Transactional
    void deleteAllByExpiryDateBefore(LocalDateTime dateTime);
}
