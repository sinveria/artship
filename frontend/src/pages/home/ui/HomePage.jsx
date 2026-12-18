import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { artApi } from '../../../entities/art/api/artApi';
import { LikeButton } from '../../../features/like/ui/LikeButton';
import { mockArts } from '../model/mockArts';
import styles from './HomePage.module.css';

const SAVED_KEY = 'artship_mock_saved_arts';

function readSavedIds() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); }
  catch { return []; }
}

function getLocalArtHeight(art) {
  if (art.height) return art.height;
  const value = String(art.id || art.createdAt || art.title || '').length % 3;
  return value === 0 ? 'tall' : value === 1 ? 'medium' : 'short';
}

function normalizeLocalArt(art) {
  return {
    ...art,
    author: art.author || art.authorUsername || 'artship.user',
    likes: Number(art.likes) || 0,
    height: getLocalArtHeight(art),
    isLocalPublication: true,
  };
}

export function HomePage() {
  const [savedIds, setSavedIds] = useState(readSavedIds);
  const [localArts, setLocalArts] = useState([]);
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').toLowerCase();

  useEffect(() => {
    let cancelled = false;
    artApi.getAll()
      .then((items) => {
        if (!cancelled) setLocalArts(Array.isArray(items) ? items.map(normalizeLocalArt) : []);
      })
      .catch(() => {
        if (!cancelled) setLocalArts([]);
      });
    return () => { cancelled = true; };
  }, []);

  const arts = useMemo(() => {
    const publicLocalArts = localArts.filter((art) => art.isPublic !== false);
    const combined = [...publicLocalArts, ...mockArts];
    return combined
      .filter((art) => {
        const searchable = `${art.title || ''} ${art.author || ''} ${art.description || ''} ${(art.tags || []).join(' ')}`.toLowerCase();
        return !query || searchable.includes(query);
      })
      .sort((a, b) => {
        if (a.isLocalPublication && !b.isLocalPublication) return -1;
        if (!a.isLocalPublication && b.isLocalPublication) return 1;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
  }, [localArts, query]);

  function toggleSave(id) {
    setSavedIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  }

  return (
    <main className={styles.page}>
      <section className={styles.intro}>
        <div>
          <p className={styles.eyebrow}>ПРОСТРАНСТВО ДЛЯ ТВОРЧЕСТВА</p>
          <h1>Находи идеи.<br /><span>Создавай своё.</span></h1>
          <p className={styles.subtitle}>Открывай работы художников, собирай вдохновение и делись собственным искусством.</p>
        </div>
        <div className={styles.introArt} aria-hidden="true">
          <span className={styles.blobOne} /><span className={styles.blobTwo} />
          <span className={styles.sparkle}>✳</span><span className={styles.introNote}>your next<br />big idea</span>
        </div>
      </section>

      <section className={styles.feedSection}>
        <div className={styles.feedHeading}>
          <div><p className={styles.eyebrow}>ЛЕНТА СООБЩЕСТВА</p><h2>Вдохновение для тебя</h2></div>
          <span className={styles.resultCount}>{arts.length} работ</span>
        </div>
        {arts.length ? (
          <div className={styles.masonry}>
            {arts.map((art) => (
              <article className={styles.artCard} key={art.id}>
                <div className={`${styles.imageWrap} ${styles[art.height || 'medium']}`}>
                  <Link className={styles.artLink} to={`/art/${encodeURIComponent(art.id)}`} aria-label={`Открыть публикацию «${art.title}»`}>
                    <img src={art.image} alt={art.title} loading="lazy" />
                  </Link>
                  {art.isLocalPublication && (
                    <LikeButton artId={art.id} initialCount={art.likes} compact />
                  )}
                  <button type="button" onClick={() => toggleSave(art.id)}
                    className={`${styles.saveButton} ${savedIds.includes(art.id) ? styles.saved : ''}`}
                    aria-label={savedIds.includes(art.id) ? 'Убрать из сохранённого' : 'Сохранить работу'}>
                    {savedIds.includes(art.id) ? '♥' : '♡'}
                  </button>
                </div>
                <div className={styles.cardInfo}>
                  <div className={styles.cardTitleRow}><h3><Link to={`/art/${encodeURIComponent(art.id)}`}>{art.title}</Link></h3></div>
                  <p><Link to={`/profile/${encodeURIComponent(art.author)}`}>@{art.author}</Link></p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}><span>⌕</span><h3>Ничего не найдено</h3><p>Попробуй изменить поисковый запрос.</p></div>
        )}
        <p className={styles.mockNotice}>Лента объединяет демонстрационные работы и твои публикации, сохранённые в этом браузере.</p>
      </section>
    </main>
  );
}
