import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { artApi } from '../../../entities/art/api/artApi';
import { tagApi } from '../../../entities/tag/api/tagApi';
import { LikeButton } from '../../../features/like/ui/LikeButton';
import styles from './HomePage.module.css';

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
  const [arts, setArts] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const normalized = query.trim().replace(/^#/, '');
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        if (!normalized) {
          const items = await artApi.getAll({ page: 0, size: 40 });
          if (active) setArts(items.map(normalizeLocalArt));
          return;
        }

        const [titleMatches, matchingTags] = await Promise.all([
          artApi.searchByTitle(normalized, { page: 0, size: 40 }),
          tagApi.search(normalized),
        ]);
        const tagNames = matchingTags.slice(0, 8).map((tag) => tag.name).filter(Boolean);
        const tagMatches = await Promise.all(
          tagNames.map((name) => artApi.searchByTagName(name, { page: 0, size: 40 }))
        );
        const unique = new Map();
        [...titleMatches, ...tagMatches.flat()].forEach((art) => {
          if (art?.id != null && art.isPublic !== false) unique.set(String(art.id), normalizeLocalArt(art));
        });
        if (active) setArts([...unique.values()]);
      } catch {
        if (active) setArts([]);
      } finally {
        if (active) setLoading(false);
      }
    }, query.trim() ? 300 : 0);

    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);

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
          <span className={styles.resultCount}>{loading ? 'Поиск…' : `${arts.length} работ`}</span>
        </div>
        <div className={styles.feedSearch}>
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Поиск артов по названию или тегу"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по названию или тегу — например, fantasy"
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск">×</button>}
        </div>
        {loading ? (
          <div className={styles.empty}><p>Ищем работы…</p></div>
        ) : arts.length ? (
          <div className={styles.masonry}>
            {arts.map((art) => (
              <article className={styles.artCard} key={art.id}>
                <div className={`${styles.imageWrap} ${styles[art.height || 'medium']}`}>
                  <Link className={styles.artLink} to={`/art/${encodeURIComponent(art.id)}`} aria-label={`Открыть публикацию «${art.title}»`}>
                    <img src={art.image} alt={art.title} loading="lazy" />
                  </Link>
                  <div className={styles.saveButton} aria-label="Поставить лайк">
                    <LikeButton artId={art.id} initialCount={art.likes} compact />
                  </div>
                </div>
                <div className={styles.cardInfo}>
                  <div className={styles.cardTitleRow}><h3><Link to={`/art/${encodeURIComponent(art.id)}`}>{art.title}</Link></h3></div>
                  <p><Link to={`/profile/${encodeURIComponent(art.author)}`}>@{art.author}</Link></p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}><span>⌕</span><h3>Ничего не найдено</h3><p>{query ? 'Попробуй изменить поисковый запрос.' : 'Пока нет опубликованных работ.'}</p></div>
        )}
      </section>
    </main>
  );
}
