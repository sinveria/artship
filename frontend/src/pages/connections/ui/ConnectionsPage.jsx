import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { Avatar, Button, Card, Input } from '../../../shared/ui';
import { getConnections, toggleFollow } from '../api/connectionsApi';
import styles from './ConnectionsPage.module.css';

const EMPTY_COUNTS = { followers: 0, following: 0 };

export function ConnectionsPage() {
  const { username = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [people, setPeople] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null);

  const tab = params.get('tab') === 'following' ? 'following' : 'followers';
  const own = user?.username?.toLowerCase() === username.toLowerCase();

  const loadConnections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getConnections(username, user, { tab, query });
      if (!result) {
        setData(null);
        setPeople([]);
        return;
      }
      setData(result);
      setPeople(result[tab]);
      setCounts(result.counts);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message
          || requestError?.response?.data?.error
          || 'Не удалось загрузить список. Попробуйте обновить страницу.',
      );
    } finally {
      setLoading(false);
    }
  }, [username, user, tab, query]);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const changeTab = (next) => {
    setParams({ tab: next });
    setQuery('');
  };

  const handleUnfollow = async (person) => {
    if (!person?.id || actionId) return;
    setActionId(person.id);
    try {
      await toggleFollow(person.id, true);
      setPeople((current) => current.filter((item) => item.id !== person.id));
      setCounts((current) => ({
        ...current,
        following: Math.max(0, current.following - 1),
      }));
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message
          || requestError?.response?.data?.error
          || 'Не удалось отменить подписку.',
      );
    } finally {
      setActionId(null);
    }
  };

  if (!loading && !data && !error) {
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
      <Link to={`/profile/${username}`} className={styles.back}>← Вернуться в профиль</Link>
      <Card as="section" padding="none" className={styles.panel}>
        <header className={styles.profile}>
          <Avatar
            src={data?.profile?.avatar}
            name={data?.profile?.displayName || username}
            size="lg"
            className={styles.avatar}
          />
          <div>
            <h1>{data?.profile?.displayName || username}</h1>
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
              {people.map((person) => (
                <article className={styles.person} key={person.id || person.username}>
                  <Link to={`/profile/${person.username}`} className={styles.personLink}>
                    <Avatar src={person.avatar} name={person.displayName || person.username} size="md" className={styles.personAvatar} />
                    <div className={styles.personInfo}>
                      <strong>{person.displayName}</strong>
                      <span>@{person.username}</span>
                      {person.bio && <small>{person.bio}</small>}
                    </div>
                  </Link>
                  {own && tab === 'following' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className={styles.following}
                      disabled={actionId === person.id}
                      onClick={() => handleUnfollow(person)}
                    >
                      {actionId === person.id ? '...' : 'Вы подписаны'}
                    </Button>
                  )}
                </article>
              ))}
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
