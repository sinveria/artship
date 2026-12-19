package com.example.artship.entities.usertagpreference.model;

import java.time.LocalDateTime;
import com.example.artship.entities.tag.model.Tag;
import com.example.artship.entities.user.model.User;
import jakarta.persistence.*;

@Entity
@Table(name = "user_tag_preferences",
       uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "tag_id"}))
public class UserTagPreference {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tag_id", nullable = false)
    private Tag tag;
    @Column(name = "view_score", nullable = false)
    private long viewScore;
    @Column(name = "like_score", nullable = false)
    private long likeScore;
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
    protected UserTagPreference() {}
    public UserTagPreference(User user, Tag tag) {
        this.user = user; this.tag = tag; this.updatedAt = LocalDateTime.now();
    }
    public Long getId() { return id; }
    public User getUser() { return user; }
    public Tag getTag() { return tag; }
    public long getViewScore() { return viewScore; }
    public long getLikeScore() { return likeScore; }
    public long getScore() { return viewScore + likeScore; }
    public void addView() { viewScore++; updatedAt = LocalDateTime.now(); }
    public void addLike() { likeScore += 5; updatedAt = LocalDateTime.now(); }
}
