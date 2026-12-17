package com.example.artship.features.auth.config;

import org.mockito.Mockito;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.features.auth.security.JwtTokenUtil;

@TestConfiguration
public class SecurityTestConfig {

    @Bean
    public JwtTokenUtil jwtTokenUtil() {
        return Mockito.mock(JwtTokenUtil.class);
    }

    @Bean
    public UserRepository userRepository() {
        return Mockito.mock(UserRepository.class);
    }
}
