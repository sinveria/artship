import { Link } from 'react-router-dom';
import { Card } from '@/shared/ui';
import styles from './ArtCard.module.css';

/**
 * Карточка публикации с вариантами отображения для ленты и профиля.
 * likeControl передаётся снаружи, чтобы entities/art не зависела от features/like.
 */
export function ArtCard({ art, variant = 'profile', isOwner = false, likeControl = null, topAction = null }) {
  if (!art) return null;

  const artUrl = `/art/${encodeURIComponent(art.id)}`;
  const profileUrl = art.author ? `/profile/${encodeURIComponent(art.author)}` : null;
  const isFeed = variant === 'feed';

  return (
    <Card as="article" padding="sm" className={`${styles.card} ${isFeed ? styles.feedCard : ''}`}>
      <div className={styles.image}>
        <Link to={artUrl} className={styles.imageLink} aria-label={`Открыть публикацию «${art.title || 'Без названия'}»`}>
          <img src={art.image} alt={art.title || 'Работа автора'} loading="lazy" />
        </Link>

        {isOwner && !isFeed && (
          <span className={styles.visibility}>
            {art.isPublic === false ? 'Приватная' : 'Публичная'}
          </span>
        )}

        {(topAction || (isFeed && likeControl)) && <div className={styles.topAction}>{topAction || likeControl}</div>}
      </div>

      <div className={styles.info}>
        <h3 className={styles.title}>
          <Link to={artUrl}>{art.title || 'Без названия'}</Link>
        </h3>

        {isFeed && profileUrl ? (
          <p className={styles.author}><Link to={profileUrl}>@{art.author}</Link></p>
        ) : (
          likeControl && <div className={styles.bottomAction}>{likeControl}</div>
        )}
      </div>
    </Card>
  );
}
