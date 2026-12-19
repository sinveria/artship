package com.example.artship.features.recommendation.service;

import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.artship.entities.art.model.Art;
import com.example.artship.entities.art.model.ArtStatus;
import com.example.artship.entities.art.repository.ArtRepository;
import com.example.artship.entities.tag.model.Tag;
import com.example.artship.entities.user.repository.UserRepository;
import com.example.artship.entities.usertagpreference.model.UserTagPreference;
import com.example.artship.entities.usertagpreference.repository.UserTagPreferenceRepository;
import com.example.artship.features.art.dto.ArtDto;
import com.example.artship.features.art.mapper.ArtMapper;
import com.example.artship.features.recommendation.dto.TagInterestDto;

@Service
@Transactional
public class RecommendationService {
    private final UserTagPreferenceRepository preferences;
    private final UserRepository users;
    private final ArtRepository arts;
    private final ArtMapper mapper;

    public RecommendationService(UserTagPreferenceRepository preferences,
            UserRepository users, ArtRepository arts, ArtMapper mapper) {
        this.preferences = preferences; this.users = users;
        this.arts = arts; this.mapper = mapper;
    }

    public void recordView(Long userId, Long artId) { updatePreferences(userId, artId, false); }
    public void recordLike(Long userId, Long artId) { updatePreferences(userId, artId, true); }

    private void updatePreferences(Long userId, Long artId, boolean liked) {
        var user = users.findById(userId).orElseThrow(() -> new IllegalArgumentException("Пользователь не найден"));
        Art art = arts.findById(artId).orElseThrow(() -> new IllegalArgumentException("Работа не найдена"));
        if (!Boolean.TRUE.equals(art.getIsPublicFlag()) && !art.getAuthor().getId().equals(userId)) return;
        for (Tag tag : art.getTags()) {
            UserTagPreference p = preferences.findByUserIdAndTagId(userId, tag.getId())
                    .orElseGet(() -> new UserTagPreference(user, tag));
            if (liked) p.addLike(); else p.addView();
            preferences.save(p);
        }
    }

    @Transactional(readOnly = true)
    public Page<ArtDto> recommend(Long userId, Pageable pageable) {
        Map<Long, Long> scores = new HashMap<>();
        for (UserTagPreference p : preferences.findPreferencesByUserId(userId)) {
            scores.put(p.getTag().getId(), p.getScore());
        }
        List<Art> candidates = arts.findByIsPublicFlagTrue(PageRequest.of(0, 500, Sort.by(Sort.Direction.DESC, "createdAt"))).getContent();
        List<Art> ranked = candidates.stream()
                .filter(a -> a.getAuthor() == null || !a.getAuthor().getId().equals(userId))
                .filter(a -> a.getStatus() == null || a.getStatus() == ArtStatus.ACTIVE)
                .sorted(Comparator.<Art>comparingLong(a -> a.getTags().stream()
                        .mapToLong(t -> scores.getOrDefault(t.getId(), 0L)).sum()).reversed()
                        .thenComparing(Art::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        int from = (int) Math.min(pageable.getOffset(), ranked.size());
        int to = Math.min(from + pageable.getPageSize(), ranked.size());
        return new PageImpl<>(ranked.subList(from, to).stream().map(mapper::toDto).toList(), pageable, ranked.size());
    }

    @Transactional(readOnly = true)
    public List<TagInterestDto> interests(Long userId) {
        return preferences.findPreferencesByUserId(userId).stream()
                .map(p -> new TagInterestDto(p.getTag().getId(), p.getTag().getName(), p.getViewScore(), p.getLikeScore(), p.getScore()))
                .toList();
    }
}
