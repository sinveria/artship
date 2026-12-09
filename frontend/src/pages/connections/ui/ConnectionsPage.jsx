import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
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
  if (!data) return <main className={styles.page}><div className={styles.empty}><h1>Пользователь не найден</h1><Link to="/">На главную</Link></div></main>;
  const people = data[tab].filter((person) => `${person.displayName} ${person.username}`.toLowerCase().includes(query.trim().toLowerCase()));
  const own = user?.username?.toLowerCase() === username.toLowerCase();
  const changeTab = (next) => { setParams({ tab: next }); setQuery(''); };
  const follow = (target) => { toggleFollow(user.username, target); setVersion((v) => v + 1); };

  return <main className={styles.page}>
    <Link to={`/profile/${username}`} className={styles.back}>← Вернуться в профиль</Link>
    <section className={styles.panel}>
      <header className={styles.profile}>
        <div className={styles.avatar}>{data.profile.avatar ? <img src={data.profile.avatar} alt="" /> : (data.profile.displayName || username).slice(0,1)}</div>
        <div><h1>{data.profile.displayName || username}</h1><p>@{username}</p></div>
      </header>
      <div className={styles.tabs}>
        <button className={tab === 'followers' ? styles.active : ''} onClick={() => changeTab('followers')}>Подписчики <span>{data.followers.length}</span></button>
        <button className={tab === 'following' ? styles.active : ''} onClick={() => changeTab('following')}>Подписки <span>{data.following.length}</span></button>
      </div>
      <label className={styles.search}><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти по имени или @username" /><button type="button" onClick={() => setQuery('')} aria-label="Очистить">{query ? '×' : ''}</button></label>
      <div className={styles.list}>
        {people.map((person) => {
          const followed = user?.username ? isFollowing(user.username, person.username) : false;
          return <article className={styles.person} key={person.id || person.username}>
            <Link to={`/profile/${person.username}`} className={styles.personLink}>
              <div className={styles.personAvatar}>{person.avatar ? <img src={person.avatar} alt="" /> : person.displayName.slice(0,1)}</div>
              <div className={styles.personInfo}><strong>{person.displayName}</strong><span>@{person.username}</span>{person.bio && <small>{person.bio}</small>}</div>
            </Link>
            {own && person.username !== user.username && <button className={followed ? styles.following : styles.follow} onClick={() => follow(person.username)}>{followed ? 'Вы подписаны' : 'Подписаться'}</button>}
          </article>;
        })}
        {!people.length && <div className={styles.empty}><span>⌕</span><h3>{query ? 'Ничего не найдено' : 'Список пока пуст'}</h3><p>{query ? 'Попробуйте изменить поисковый запрос.' : 'Здесь появятся пользователи.'}</p></div>}
      </div>
    </section>
    <p className={styles.note}>Подписки и подписчики пока используют демонстрационные данные.</p>
  </main>;
}
