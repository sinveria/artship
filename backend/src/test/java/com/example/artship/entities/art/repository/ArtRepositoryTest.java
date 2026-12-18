package com.example.artship.entities.art.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.user.model.User;
import com.example.artship.entities.user.repository.UserRepository;

@DataJpaTest
class ArtRepositoryTest {

    @Autowired
    private ArtRepository artRepository;

    @Autowired
    private UserRepository userRepository;

    private User author;

    @BeforeEach
    void setUp() {
        artRepository.deleteAll();
        userRepository.deleteAll();

        author = new User();
        author.setUsername("art-author");
        author.setEmail("art-author@example.com");
        author.setPasswordHash("test-password");
        author = userRepository.saveAndFlush(author);
    }

    @Test
    void findByIsPublicFlagTrueShouldReturnOnlyPublicArtsWithPagination() {
        Art publicArt = new Art("Public artwork", "public-image.png", author);
        publicArt.setIsPublicFlag(true);

        Art privateArt = new Art("Private artwork", "private-image.png", author);
        privateArt.setIsPublicFlag(false);

        artRepository.saveAndFlush(publicArt);
        artRepository.saveAndFlush(privateArt);

        Page<Art> result = artRepository.findByIsPublicFlagTrue(
                PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"))
        );

        assertEquals(1, result.getTotalElements());
        assertEquals(1, result.getContent().size());
        assertEquals("Public artwork", result.getContent().get(0).getTitle());
        assertTrue(result.getContent().get(0).getIsPublicFlag());
    }

    @Test
    void findByIsPublicFlagTrueShouldReturnEmptyPageWhenNoPublicArtsExist() {
        Art privateArt = new Art("Private artwork", "private-image.png", author);
        privateArt.setIsPublicFlag(false);
        artRepository.saveAndFlush(privateArt);

        Page<Art> result = artRepository.findByIsPublicFlagTrue(
                PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"))
        );

        assertTrue(result.isEmpty());
        assertEquals(0, result.getTotalElements());
    }
}
