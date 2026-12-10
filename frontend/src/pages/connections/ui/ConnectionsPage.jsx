import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { Avatar, Button, Card, Input } from '../../../shared/ui';
import { getConnections, isFollowing, toggleFollow } from '../api/connectionsApi';
import styles from './ConnectionsPage.module.css';

export function ConnectionsPage() {
  const { username = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [version, setVersion] = useState(0);
  const tab = params.get('tab') === 'following' ? 'following' : 'followers';
  const data = useMemo(() => getConnections(username, user), [username, user, version]);
  if (!data) return <main className={styles.page}><div className={styles.empty}><h1>Пользователь не найден</h1><Button as={Link} to="/" variant="ghost">На главную</Button></div></main>;
  const people = data[tab].filter((person) => `${person.displayName} ${person.username}`.toLowerCase().includes(query.trim().toLowerCase()));
  const own = user?.username?.toLowerCase() === username.toLowerCase();
  const changeTab = (next) => { setParams({ tab: next }); setQuery(''); };
  const follow = (target) => { toggleFollow(user.username, target); setVersion((v) => v + 1); };

  return <main className={styles.page}>
    <Link to={`/profile/${username}`} className={styles.back}>← Вернуться в профиль</Link>
    <Card as="section" padding="none" className={styles.panel}>
      <header className={styles.profile}>
        <Avatar src={data.profile.avatar} name={data.profile.displayName || username} size="lg" className={styles.avatar} />
        <div><h1>{data.profile.displayName || username}</h1><p>@{username}</p></div>
      </header>
      <div className={styles.tabs} role="tablist" aria-label="Подписки и подписчики">
        <Button type="button" role="tab" variant="tab" aria-selected={tab === 'followers'} onClick={() => changeTab('followers')}>Подписчики <span>{data.followers.length}</span></Button>
        <Button type="button" role="tab" variant="tab" aria-selected={tab === 'following'} onClick={() => changeTab('following')}>Подписки <span>{data.following.length}</span></Button>
      </div>
      <div className={styles.search}>
        <span aria-hidden="true">⌕</span>
        <Input className={styles.searchInput} aria-label="Поиск пользователей" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти по имени или @username" />
        <Button type="button" variant="ghost" size="sm" onClick={() => setQuery('')} aria-label="Очистить поиск" disabled={!query}>×</Button>
      </div>
      <div className={styles.list}>
        {people.map((person) => {
          const followed = user?.username ? isFollowing(user.username, person.username) : false;
          return <article className={styles.person} key={person.id || person.username}>
            <Link to={`/profile/${person.username}`} className={styles.personLink}>
              <Avatar src={person.avatar} name={person.displayName || person.username} size="md" className={styles.personAvatar} />
              <div className={styles.personInfo}><strong>{person.displayName}</strong><span>@{person.username}</span>{person.bio && <small>{person.bio}</small>}</div>
            </Link>
            {own && person.username !== user.username && (
              <Button type="button" size="sm" variant={followed ? 'secondary' : 'primary'} className={followed ? styles.following : styles.follow} onClick={() => follow(person.username)}>
                {followed ? 'Вы подписаны' : 'Подписаться'}
              </Button>
            )}
          </article>;
        })}
        {!people.length && <div className={styles.empty}><span>⌕</span><h3>{query ? 'Ничего не найдено' : 'Список пока пуст'}</h3><p>{query ? 'Попробуйте изменить поисковый запрос.' : 'Здесь появятся пользователи.'}</p></div>}
      </div>
    </Card>
    <p className={styles.note}>Подписки и подписчики пока используют демонстрационные данные.</p>
  </main>;
}
