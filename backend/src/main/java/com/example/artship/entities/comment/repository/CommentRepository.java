
package com.example.artship.entities.comment.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Repository;

import com.example.artship.entities.comment.model.Comment;

@Repository
public interface CommentRepository extends JpaRepository<Comment, Long> {

    List<Comment> findByArtId(Long artId);

    /**
     * Break self-references first so every comment for an art can be deleted
     * without violating the parent_comment_id foreign key.
     */
    @Modifying
    @Transactional
    @Query("UPDATE Comment c SET c.parentComment = null WHERE c.art.id = :artId")
    void detachParentCommentsByArtId(@Param("artId") Long artId);

    @Modifying
    @Transactional
    @Query("DELETE FROM Comment c WHERE c.art.id = :artId")
    void deleteAllByArtId(@Param("artId") Long artId);

    /** Detach surviving replies before deleting a user's comments or comments on their arts. */
    @Modifying
    @Transactional
    @Query(value = "UPDATE comments SET parent_comment_id = NULL "
            + "WHERE parent_comment_id IN (SELECT target.id FROM comments target "
            + "LEFT JOIN arts a ON a.id = target.art_id "
            + "WHERE target.user_id = :userId OR a.author_id = :userId)",
            nativeQuery = true)
    void detachRepliesToCommentsOwnedByUser(@Param("userId") Long userId);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM comments WHERE user_id = :userId OR art_id IN "
            + "(SELECT id FROM arts WHERE author_id = :userId)", nativeQuery = true)
    void deleteAllByUserOrArtAuthorId(@Param("userId") Long userId);

    Page<Comment> findByArtId(Long artId, Pageable pageable);

    List<Comment> findByArtIdAndHiddenFalse(Long artId);

    Page<Comment> findByArtIdAndHiddenFalse(
            Long artId,
            Pageable pageable
    );

    List<Comment> findByUserId(Long userId);

    List<Comment> findByParentCommentId(Long parentCommentId);

    List<Comment> findByArtIdAndParentCommentIsNull(Long artId);

    List<Comment> findByArtIdAndParentCommentIsNullAndHiddenFalse(
            Long artId
    );

    long countByArtId(Long artId);

    long countByArtIdAndHiddenFalse(Long artId);

    long countByUserId(Long userId);

    long countByParentCommentId(Long parentCommentId);

    boolean existsByIdAndUserId(Long id, Long userId);
}