package com.example.artship.features.follow.dto;

import com.example.artship.entities.user.model.User;

public class UserFollowInfoDto {

    private Long id;
    private String username;
    private String displayName;
    private String avatarUrl;
    private Boolean isPublic;

    public UserFollowInfoDto() {
    }

    public UserFollowInfoDto(User user) {
        if (user == null) {
            throw new IllegalArgumentException("User must not be null");
        }

        this.id = user.getId();
        this.username = user.getUsername();
        this.displayName = user.getDisplayName();
        this.avatarUrl = user.getAvatarUrl();
        this.isPublic = user.getIsPublic();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
    }

    public Boolean getIsPublic() {
        return isPublic;
    }

    public void setIsPublic(Boolean isPublic) {
        this.isPublic = isPublic;
    }
}