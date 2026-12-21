package com.example.artship.entities.usertagpreference.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.example.artship.entities.usertagpreference.model.UserTagPreference;

public interface UserTagPreferenceRepository extends JpaRepository<UserTagPreference, Long> {
    @Modifying
    @Transactional
    void deleteAllByUserId(Long userId);
    Optional<UserTagPreference> findByUserIdAndTagId(Long userId, Long tagId);
    @Query("select p from UserTagPreference p join fetch p.tag where p.user.id = :userId order by (p.viewScore + p.likeScore) desc")
    List<UserTagPreference> findPreferencesByUserId(@Param("userId") Long userId);
}
