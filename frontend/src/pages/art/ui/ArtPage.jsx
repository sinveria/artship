import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { artApi } from '../../../entities/art/api/artApi';
import { getProfileByUsername } from '../../../entities/user/api/userApi';
import { useAuth } from '../../../features/auth/model/AuthContext';
import styles from './ArtPage.module.css';

const SAVED_KEY = 'artship_mock_saved_arts';

function readSavedIds() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export function ArtPage() {
  const { artId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [art, setArt] = useState(null);
  const [authorProfile, setAuthorProfile] = useState(null);
  const [savedIds, setSavedIds] = useState(readSavedIds);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setArt(null);
    setAuthorProfile(null);

    artApi.getById(decodeURIComponent(artId))
      .then(async (result) => {
        if (cancelled || !result) return;
        setArt(result);
        const isCurrentAuthor = user && (
          (result.authorId && String(result.authorId) === String(user.id))
          || result.author?.toLowerCase() === user.username?.toLowerCase()
        );
        if (isCurrentAuthor) {
          setAuthorProfile(user);
          return;
        }
        if (result.author) {
          const profile = await getProfileByUsername(result.author);
          if (!cancelled) setAuthorProfile(profile);
        }
      })
      .catch(() => {
        if (!cancelled) setArt(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [artId, user]);

  const isOwner = Boolean(user && art && (
    (art.authorId && String(art.authorId) === String(user.id))
    || art.author?.toLowerCase() === user.username?.toLowerCase()
  ));
  const isPrivate = art?.isPublic === false || art?.visibility === 'private';
  const canView = !isPrivate || isOwner;
  const authorName = authorProfile?.displayName || art?.authorName || art?.author || 'Автор ArtShip';
  const authorUsername = art?.author || authorProfile?.username || '';
  const authorAvatar = authorProfile?.avatar || '';
  const tags = useMemo(() => Array.isArray(art?.tags) ? art.tags : [], [art]);

  function toggleSave() {
    if (!art) return;
    setSavedIds((current) => {
      const exists = current.some((id) => String(id) === String(art.id));
      const next = exists ? current.filter((id) => String(id) !== String(art.id)) : [...current, art.id];
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  }

  if (loading) {
    return <main className={styles.statePage}><div className={styles.loader} /><p>Загружаем публикацию…</p></main>;
  }

  if (!art) {
    return (
      <main className={styles.statePage}>
        <div className={styles.stateIcon}>⌕</div>
        <h1>Публикация не найдена</h1>
        <p>Возможно, работа была удалена или ссылка устарела.</p>
        <button type="button" className={styles.primaryButton} onClick={() => navigate('/')}>Вернуться в ленту</button>
      </main>
    );
  }

  if (!canView) {
    return (
      <main className={styles.statePage}>
        <div className={styles.stateIcon}>◉</div>
        <h1>Это приватная публикация</h1>
        <p>Работу может просматривать только её автор.</p>
        <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.primaryButton}>Перейти в профиль автора</Link>
      </main>
    );
  }

  const isSaved = savedIds.some((id) => String(id) === String(art.id));

  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <button type="button" className={styles.backButton} onClick={() => navigate(-1)}>← Назад</button>
        <span>ПУБЛИКАЦИЯ</span>
      </div>

      <article className={styles.post}>
        <div className={styles.imagePanel}>
          <img className={styles.mainImage} src={art.image} alt={art.title || 'Работа автора'} />
        </div>

        <div className={styles.details}>
          <div className={styles.authorRow}>
            <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.authorAvatar} aria-label={`Открыть профиль ${authorName}`}>
              {authorAvatar ? <img src={authorAvatar} alt="" /> : <span>{authorName.slice(0, 1).toUpperCase()}</span>}
            </Link>
            <div className={styles.authorText}>
              <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.authorName}>{authorName}</Link>
              <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.authorHandle}>@{authorUsername}</Link>
            </div>
            <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.profileLink}>Профиль автора <span>↗</span></Link>
          </div>

          <div className={styles.content}>
            <h1>{art.title || 'Без названия'}</h1>
            {art.createdAt && <p className={styles.date}>{formatDate(art.createdAt)}</p>}
            {art.description && <p className={styles.description}>{art.description}</p>}
            {tags.length > 0 && <div className={styles.tags}>{tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
          </div>

          <div className={styles.footer}>
            <div className={styles.engagement}><span>♡</span><strong>{Number(art.likes) || 0}</strong><span>отметок нравится</span></div>
            <button type="button" onClick={toggleSave} className={`${styles.saveButton} ${isSaved ? styles.saved : ''}`}>
              <span>{isSaved ? '♥' : '♡'}</span>{isSaved ? 'Сохранено' : 'Сохранить'}
            </button>
          </div>
          <div className={styles.authorNote}>Работа опубликована на ArtShip. Поддержи автора, посетив его профиль.</div>
        </div>
      </article>
    </main>
  );
}
