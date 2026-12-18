import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { getProfileByUsername } from '../../../entities/user/api/userApi';
import { followApi } from '../../../entities/follow/api/followApi';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';
import { Avatar, Button, Card, Input } from '../../../shared/ui';
import styles from './ConnectionsPage.module.css';

export function ConnectionsPage() {
  const { username = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [profile, setProfile] = useState(null);
  const [people, setPeople] = useState([]);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followState, setFollowState] = useState({});
  const [pending, setPending] = useState({});

  const tab = params.get('tab') === 'following' ? 'following' : 'followers';
  const own = user?.username?.toLowerCase() === username.toLowerCase();

  // Load the profile and canonical counters from the API.
  useEffect(() => {
    let active = true;
    setProfile(null);
    getProfileByUsername(username)
      .then((result) => {
        if (!active) return;
        setProfile(result);
        setCounts({
          followers: Number(result?.followers) || 0,
          following: Number(result?.following) || 0,
        });
      })
      .catch((requestError) => {
        if (active) {
          setProfile(null);
          setError(
            requestError?.response?.data?.message
              || 'Не удалось загрузить профиль.',
          );
        }
      });
    return () => { active = false; };
  }, [username]);

  const loadPeople = useCallback(async () => {
    if (!profile?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    try {
      const request = tab === 'followers'
        ? followApi.getFollowers
        : followApi.getFollowing;
      const result = await request(profile.id, {
        page: 0,
        size: 100,
        username: query.trim(),
      });
      if (!active) return;

      const key = tab === 'followers' ? 'follower' : 'following';
      const nextPeople = (result.items || [])
        .map((item) => item?.[key])
        .filter((person) => person?.id != null);

      setPeople(nextPeople);
      // Search results are filtered; keep the server's full counters in the tabs.
    } catch (requestError) {
      setPeople([]);
      setError(
        requestError?.response?.data?.message
          || requestError?.response?.data?.error
          || 'Не удалось загрузить список. Попробуйте обновить страницу.',
      );
    } finally {
      if (active) setLoading(false);
    }
    return () => { active = false; };
  }, [profile?.id, tab, query]);

  useEffect(() => {
    let active = true;
    if (!profile?.id) {
      setLoading(true);
      return () => { active = false; };
    }

    setLoading(true);
    setError('');
    const request = tab === 'followers'
      ? followApi.getFollowers
      : followApi.getFollowing;

    request(profile.id, { page: 0, size: 100, username: query.trim() })
      .then((result) => {
        if (!active) return;
        const key = tab === 'followers' ? 'follower' : 'following';
        setPeople((result.items || [])
          .map((item) => item?.[key])
          .filter((person) => person?.id != null));
      })
      .catch((requestError) => {
        if (!active) return;
        setPeople([]);
        setError(
          requestError?.response?.data?.message
            || requestError?.response?.data?.error
            || 'Не удалось загрузить список. Попробуйте обновить страницу.',
        );
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [profile?.id, tab, query]);

  // Check each listed account against the currently authenticated user.
  useEffect(() => {
    let active = true;
    if (!user?.id || !people.length) {
      setFollowState({});
      return () => { active = false; };
    }

    Promise.all(people.map(async (person) => {
      try {
        return [String(person.id), await followApi.isFollowing(person.id)];
      } catch {
        return [String(person.id), false];
      }
    })).then((entries) => {
      if (active) setFollowState(Object.fromEntries(entries));
    });

    return () => { active = false; };
  }, [user?.id, people]);

  const changeTab = (next) => {
    setParams({ tab: next });
    setQuery('');
  };

  async function toggleFollow(person) {
    if (!user) {
      navigate('/login', {
        state: { from: `/connections/${encodeURIComponent(username)}?tab=${tab}` },
      });
      return;
    }
    if (!person?.id || String(person.id) === String(user.id) || pending[person.id]) return;

    const id = String(person.id);
    const wasFollowing = Boolean(followState[id]);

    setPending((current) => ({ ...current, [id]: true }));
    setError('');
    // Update immediately; roll back if the API rejects the request.
    setFollowState((current) => ({ ...current, [id]: !wasFollowing }));

    try {
      if (wasFollowing) {
        await followApi.unfollow(person.id);
      } else {
        await followApi.follow(person.id);
      }
    } catch (requestError) {
      // The server rejected the mutation: restore the previous button state.
      setFollowState((current) => ({ ...current, [id]: wasFollowing }));
      setError(
        requestError?.response?.data?.message
          || requestError?.response?.data?.error
          || 'Не удалось изменить подписку. Попробуйте ещё раз.',
      );
      setPending((current) => ({ ...current, [id]: false }));
      return;
    }

    // On the owner's own Connections page, following/unfollowing someone
    // changes the owner's "Подписки" counter immediately.
    const isOwnConnectionsPage = String(profile?.id) === String(user?.id);
    if (isOwnConnectionsPage) {
      setCounts((current) => ({
        ...current,
        following: Math.max(0, current.following + (wasFollowing ? -1 : 1)),
      }));
    }

    // Reconcile displayed counters with the backend after a successful change.
    try {
      const freshCounts = await followApi.getCounts(profile.id);
      setCounts({
        followers: Number(freshCounts?.followers) || 0,
        following: Number(freshCounts?.following) || 0,
      });
    } catch {
      // Keep the optimistic counter if the count endpoint is temporarily unavailable.
    } finally {
      setPending((current) => ({ ...current, [id]: false }));
    }
  }

  if (!profile && !loading && !error) {
    return (
      <main className={styles.page}>
        <div className={styles.empty}>
          <h1>Пользователь не найден</h1>
          <Button as={Link} to="/" variant="ghost">На главную</Button>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <Link to={`/profile/${encodeURIComponent(username)}`} className={styles.back}>
        ← Вернуться в профиль
      </Link>
      <Card as="section" padding="none" className={styles.panel}>
        <header className={styles.profile}>
          <Avatar
            src={getStorageImageUrl(profile?.avatarUrl || profile?.avatarKey || profile?.avatar || '')}
            name={profile?.displayName || username}
            size="lg"
            className={styles.avatar}
          />
          <div>
            <h1>{profile?.displayName || username}</h1>
            <p>@{username}</p>
          </div>
        </header>

        <div className={styles.tabs} role="tablist" aria-label="Подписки и подписчики">
          <Button type="button" role="tab" variant="tab" aria-selected={tab === 'followers'} onClick={() => changeTab('followers')}>
            Подписчики <span>{counts.followers}</span>
          </Button>
          <Button type="button" role="tab" variant="tab" aria-selected={tab === 'following'} onClick={() => changeTab('following')}>
            Подписки <span>{counts.following}</span>
          </Button>
        </div>

        <div className={styles.search}>
          <span aria-hidden="true">⌕</span>
          <Input
            className={styles.searchInput}
            aria-label="Поиск пользователей"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Найти по имени или @username"
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => setQuery('')} aria-label="Очистить поиск" disabled={!query}>×</Button>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.list} aria-busy={loading}>
          {loading ? (
            <div className={styles.empty}><p>Загружаем список...</p></div>
          ) : (
            <>
              {people.map((person) => {
                const id = String(person.id);
                const isSelf = String(person.id) === String(user?.id);
                const following = Boolean(followState[id]);

                return (
                  <article className={styles.person} key={id}>
                    <Link to={`/profile/${encodeURIComponent(person.username)}`} className={styles.personLink}>
                      <Avatar
                        src={getStorageImageUrl(person.avatarUrl || person.avatarKey || person.avatar || '')}
                        name={person.displayName || person.username}
                        size="md"
                        className={styles.personAvatar}
                      />
                      <div className={styles.personInfo}>
                        <strong>{person.displayName || person.username}</strong>
                        <span>@{person.username}</span>
                      </div>
                    </Link>

                    {user && !isSelf && (
                      <Button
                        type="button"
                        size="sm"
                        variant={following ? 'secondary' : 'primary'}
                        className={following ? styles.following : styles.follow}
                        loading={Boolean(pending[id])}
                        disabled={Boolean(pending[id])}
                        aria-pressed={following}
                        onClick={() => toggleFollow(person)}
                      >
                        {following ? 'Вы подписаны' : 'Подписаться'}
                      </Button>
                    )}
                  </article>
                );
              })}
              {!people.length && (
                <div className={styles.empty}>
                  <span>⌕</span>
                  <h3>{query ? 'Ничего не найдено' : 'Список пока пуст'}</h3>
                  <p>{query ? 'Попробуйте изменить поисковый запрос.' : 'Здесь появятся пользователи.'}</p>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
      <p className={styles.note}>Списки подписчиков и подписок загружаются с сервера ArtShip.</p>
    </main>
  );
}
