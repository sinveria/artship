package com.example.artship.features.recommendation.dto;

public record TagInterestDto(Long tagId, String tag, long viewScore, long likeScore, long score) {}
