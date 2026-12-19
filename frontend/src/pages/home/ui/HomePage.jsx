import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { artApi } from '../../../entities/art/api/artApi';
import { recommendationApi } from '../../../entities/recommendation/api/recommendationApi';
import { followApi } from '../../../entities/follow/api/followApi';
import { tagApi } from '../../../entities/tag/api/tagApi';
import { useAuth } from '../../../features/auth/model/AuthContext';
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

function uniquePublicArts(items) {
  const unique = new Map();
  items.forEach((art) => {
    if (art?.id != null && art.isPublic !== false) {
      unique.set(String(art.id), normalizeLocalArt(art));
    }
  });
  return [...unique.values()];
}

async function searchArts(query) {
  const normalized = query.trim().replace(/^#/, '');
  if (!normalized) return artApi.getAll({ page: 0, size: 40 });

  const [titleMatches, matchingTags] = await Promise.all([
    artApi.searchByTitle(normalized, { page: 0, size: 40 }),
    tagApi.search(normalized),
  ]);
  const tagNames = matchingTags.slice(0, 8).map((tag) => tag.name).filter(Boolean);
  const tagMatches = await Promise.all(
    tagNames.map((name) => artApi.searchByTagName(name, { page: 0, size: 40 })),
  );
  return uniquePublicArts([...titleMatches, ...tagMatches.flat()]);
}

async function getFollowingArts(userId) {
  if (!userId) return [];

  const page = await followApi.getFollowing(userId, { page: 0, size: 100 });
  const followedUsers = (page.items || [])
    .map((item) => item?.following)
    .filter((user) => user?.id != null);

  if (!followedUsers.length) return [];

  const authorArts = await Promise.all(
    followedUsers.map((author) => artApi.getByAuthor(author.id, { page: 0, size: 100 })),
  );
  return uniquePublicArts(authorArts.flat());
}

export function HomePage() {
  const { user } = useAuth();
  const [arts, setArts] = useState([]);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('recommendations');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [interests, setInterests] = useState([]);

  const normalizedQuery = useMemo(() => query.trim(), [query]);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setInterests([]);
      return undefined;
    }

    recommendationApi.getInterests()
      .then((result) => {
        if (!active) return;
        const sorted = [...result].sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
        setInterests(sorted);

        if (import.meta.env.DEV) {
          const rows = sorted.map((item) => ({
            tag: item.tag,
            views: Number(item.viewScore || 0),
            likes: Number(item.likeScore || 0),
            total: Number(item.score || 0),
          }));
          console.groupCollapsed(`[ArtShip recommendations] Интересы пользователя @${user.username || user.id} (ID: ${user.id})`);
          console.info('Теги и накопленные баллы (просмотр = 1, лайк = 5):');
          if (rows.length) console.table(rows);
          else console.info('Пока нет накопленных предпочтений по тегам.');
          console.info('Всего тегов:', rows.length);
          console.info('Сумма баллов:', rows.reduce((sum, row) => sum + row.total, 0));
          console.groupEnd();
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setInterests([]);
        if (import.meta.env.DEV) {
          console.error('[ArtShip recommendations] Не удалось загрузить интересы пользователя:', requestError);
        }
      });

    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        let items;
        if (activeTab === 'subscriptions') {
          if (!user?.id) {
            items = [];
          } else {
            const followedArts = await getFollowingArts(user.id);
            if (!active) return;
            if (normalizedQuery) {
              const matches = await searchArts(normalizedQuery);
              const followedIds = new Set(followedArts.map((art) => String(art.id)));
              items = matches.filter((art) => followedIds.has(String(art.id)));
            } else {
              items = followedArts;
            }
          }
        } else if (user?.id) {
          // Персональная лента сохраняет порядок ранжирования backend.
          items = await recommendationApi.getRecommendations({ page: 0, size: 40 });
          if (!active) return;
          if (import.meta.env.DEV) {
            console.info(`[ArtShip recommendations] Получено публикаций для @${user.username || user.id} (ID: ${user.id}): ${items.length}`);
          }

          // Поиск в рекомендациях фильтрует уже ранжированную выборку,
          // не подменяя её обычной публичной лентой.
          if (normalizedQuery) {
            const needle = normalizedQuery.replace(/^#/, '').toLocaleLowerCase();
            items = items.filter((art) => (
              String(art.title || '').toLocaleLowerCase().includes(needle)
              || (art.tags || []).some((tag) => String(tag).toLocaleLowerCase().includes(needle))
            ));
          }

        } else {
          // Для гостя персональные рекомендации недоступны: показываем общую ленту.
          items = await searchArts(normalizedQuery);
          if (active) setInterests([]);
        }

        if (active) setArts(uniquePublicArts(items));
      } catch {
        if (active) {
          setError(activeTab === 'subscriptions'
            ? 'Не удалось загрузить ленту подписок. Попробуй обновить страницу.'
            : 'Не удалось загрузить ленту. Попробуй обновить страницу.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, normalizedQuery ? 300 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeTab, normalizedQuery, user?.id]);

  const emptyMessage = activeTab === 'subscriptions'
    ? (user?.id ? 'В ленте пока нет работ от авторов, на которых ты подписан.' : 'Войди в аккаунт, чтобы видеть публикации авторов, на которых ты подписан.')
    : 'Пока нет опубликованных работ.';

  return (
    <main className={styles.page}>
      <section className={styles.feedSection}>
        <div className={styles.feedHeading}>
          <div>
            <p className={styles.eyebrow}>ЛЕНТА СООБЩЕСТВА</p>
            <h2>Вдохновение для тебя</h2>
          </div>
        </div>

        <div className={styles.feedSearch}>
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Поиск артов по названию или тегу"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по названию или тегу — например, fantasy"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск">×</button>
          )}
        </div>

        <div className={styles.feedTabs} role="tablist" aria-label="Тип ленты">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recommendations'}
            className={activeTab === 'recommendations' ? styles.activeTab : ''}
            onClick={() => setActiveTab('recommendations')}
          >
            Рекомендации
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'subscriptions'}
            className={activeTab === 'subscriptions' ? styles.activeTab : ''}
            onClick={() => setActiveTab('subscriptions')}
          >
            Подписки
          </button>
        </div>

        {activeTab === 'recommendations' && user?.id && interests.length > 0 && (
          <div className={styles.interests} aria-label="Ваши интересы">
            <span>Ваши интересы:</span>
            {interests
              .slice()
              .sort((a, b) => Number(b.score || 0) - Number(a.score || 0))
              .slice(0, 6)
              .map((interest) => (
                <button
                  type="button"
                  key={interest.tagId ?? interest.tag}
                  onClick={() => setQuery(interest.tag || '')}
                  title={`Интерес: ${interest.score ?? 0} баллов`}
                >
                  #{interest.tag}
                </button>
              ))}
          </div>
        )}

        <div className={styles.feedStatus} aria-live="polite">
          {loading && <span>Обновляем ленту…</span>}
          {!loading && error && <span className={styles.error}>{error}</span>}
          {!loading && !error && <span>{arts.length} {arts.length === 1 ? 'работа' : 'работ'}</span>}
        </div>

        <div className={styles.feedContent} aria-busy={loading}>
          {error ? (
            <div className={styles.empty}><p>{error}</p></div>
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
            <div className={styles.empty}>
              <span>⌕</span>
              <h3>{normalizedQuery ? 'Ничего не найдено' : 'Лента пока пуста'}</h3>
              <p>{normalizedQuery ? 'Попробуй изменить поисковый запрос.' : emptyMessage}</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
