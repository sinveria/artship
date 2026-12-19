import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth/model/AuthContext';
import { addLike, getIsLiked, getLikeCount, removeLike } from '../api/likeApi';
import styles from './LikeButton.module.css';

export function LikeButton({ artId, initialCount = 0, compact = false }) {
  const { user, isAuthenticated } = useAuth();
  const [count, setCount] = useState(Number(initialCount) || 0);
  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!artId) return undefined;

    const requests = [getLikeCount(artId)];
    if (isAuthenticated && user?.id) requests.push(getIsLiked(user.id, artId));

    Promise.all(requests)
      .then(([nextCount, nextLiked = false]) => {
        if (!active) return;
        setCount(nextCount);
        setLiked(nextLiked);
      })
      .catch(() => {
        // Keep the server-provided initial count if the API is temporarily unavailable.
      });

    const handleLikeChange = (event) => {
      if (String(event.detail?.artId) !== String(artId)) return;
      if (Number.isFinite(event.detail?.count)) setCount(event.detail.count);
      if (typeof event.detail?.liked === 'boolean') setLiked(event.detail.liked);
    };
    window.addEventListener('artship:like-change', handleLikeChange);

    return () => {
      active = false;
      window.removeEventListener('artship:like-change', handleLikeChange);
    };
  }, [artId, user?.id, isAuthenticated]);

  const toggle = useCallback(async (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    if (!isAuthenticated || !user?.id) {
      setError('Войди в аккаунт, чтобы поставить лайк.');
      return;
    }
    if (loading) return;

    const previousLiked = liked;
    const previousCount = count;
    setLiked(!previousLiked);
    setCount(Math.max(0, previousCount + (previousLiked ? -1 : 1)));
    setLoading(true);
    setError('');

    try {
      if (previousLiked) await removeLike(user.id, artId);
      else await addLike(user.id, artId);

      const nextLiked = !previousLiked;
      const optimisticCount = Math.max(0, previousCount + (nextLiked ? 1 : -1));
      setLiked(nextLiked);
      setCount(optimisticCount);
      window.dispatchEvent(new CustomEvent('artship:like-change', {
        detail: { artId: String(artId), count: optimisticCount, liked: nextLiked },
      }));

      // Reconcile with the canonical server count without undoing a successful like
      // if this follow-up count request happens to fail.
      getLikeCount(artId)
        .then((confirmedCount) => {
          setCount(confirmedCount);
          window.dispatchEvent(new CustomEvent('artship:like-change', {
            detail: { artId: String(artId), count: confirmedCount, liked: nextLiked },
          }));
        })
        .catch(() => {});
    } catch (requestError) {
      setLiked(previousLiked);
      setCount(previousCount);
      setError(requestError?.response?.data?.message || 'Не удалось изменить лайк. Попробуй ещё раз.');
    } finally {
      setLoading(false);
    }
  }, [artId, count, isAuthenticated, liked, loading, user?.id]);

  return (
    <span className={`${styles.wrapper} ${compact ? styles.compact : ''}`}>
      <button
        type="button"
        className={`${styles.button} ${liked ? styles.liked : ''}`}
        onClick={toggle}
        disabled={loading}
        aria-pressed={liked}
        aria-label={liked ? 'Убрать лайк' : 'Поставить лайк'}
        title={error || (liked ? 'Убрать лайк' : 'Нравится')}
      >
        <span aria-hidden="true">{liked ? '♥' : '♡'}</span>
        <strong>{count}</strong>
      </button>
      {error && <span className={styles.error} role="status">{error}</span>}
    </span>
  );
}
