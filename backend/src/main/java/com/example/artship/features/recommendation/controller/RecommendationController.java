package com.example.artship.features.recommendation.controller;

import java.util.List;
import org.springframework.data.domain.*;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.example.artship.features.auth.security.CurrentUser;
import com.example.artship.features.auth.security.CustomUserDetails;
import com.example.artship.features.art.dto.ArtDto;
import com.example.artship.features.recommendation.dto.TagInterestDto;
import com.example.artship.features.recommendation.service.RecommendationService;

@RestController
@RequestMapping("/api/recommendations")
public class RecommendationController {
    private final RecommendationService service;
    public RecommendationController(RecommendationService service) { this.service = service; }

    @GetMapping
    public Page<ArtDto> recommendations(@CurrentUser CustomUserDetails user,
            @PageableDefault(size = 20) Pageable pageable) {
        return service.recommend(user.getId(), pageable);
    }

    @GetMapping("/interests")
    public List<TagInterestDto> interests(@CurrentUser CustomUserDetails user) {
        return service.interests(user.getId());
    }

    @PostMapping("/view/{artId}")
    public ResponseEntity<Void> viewed(@CurrentUser CustomUserDetails user, @PathVariable Long artId) {
        service.recordView(user.getId(), artId);
        return ResponseEntity.noContent().build();
    }
}
