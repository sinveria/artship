import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { searchUsers } from '../../../entities/user/api/userApi';
import { Avatar, Button } from '../../../shared/ui';
import styles from './Header.module.css';

const navItems = [
  { to: '/', label: 'Главная', icon: '⌂' },
];

export function Header() {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();
  const { user, isAuthenticated, signOut } = useAuth();

  useEffect(() => {
    function handleOutsideClick(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const normalized = query.trim().replace(/^@/, '');
    if (normalized.length < 2) {
      setUsers([]);
      setSearching(false);
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchUsers(normalized, { page: 0, size: 8 });
        if (active) setUsers(results.filter((person) => person?.username));
      } catch {
        if (active) setUsers([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  function openUser(person) {
    setOpen(false);
    setQuery('');
    setUsers([]);
    navigate(`/profile/${encodeURIComponent(person.username)}`);
  }

  function submitSearch(event) {
    event.preventDefault();
    if (users.length) openUser(users[0]);
  }

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/" aria-label="ArtShip — главная">
          <span className={styles.brandMark}>A</span>
          <span>ArtShip</span>
        </Link>

        <nav className={styles.navigation} aria-label="Основная навигация">
          {navItems.map((item) => (
            <Button
              key={item.to}
              as={NavLink}
              to={item.to}
              end={item.to === '/'}
              variant="nav"
              size="sm"
              className={styles.navButton}
            >
              <span className={styles.navIcon} aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </Button>
          ))}
          {isAuthenticated && (
            <Button
              as={NavLink}
              to={`/profile/${encodeURIComponent(user.username)}?tab=collections`}
              variant="nav"
              size="sm"
              className={styles.navButton}
            >
              <span className={styles.navIcon} aria-hidden="true">▤</span>
              <span>Коллекции</span>
            </Button>
          )}
        </nav>

        <div className={styles.searchWrap} ref={searchRef}>
          <form className={styles.search} onSubmit={submitSearch} role="search">
            <span className={styles.searchIcon} aria-hidden="true">⌕</span>
            <input
              aria-label="Поиск пользователей"
              aria-expanded={open && query.trim().length >= 2}
              aria-controls="header-user-search-results"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
              onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
              placeholder="Поиск пользователей"
            />
            {query && (
              <button type="button" className={styles.clear} onClick={() => { setQuery(''); setUsers([]); setOpen(false); }} aria-label="Очистить поиск">
                ×
              </button>
            )}
          </form>
          {open && query.trim().replace(/^@/, '').length >= 2 && (
            <div className={styles.searchDropdown} id="header-user-search-results" role="listbox">
              {searching ? (
                <p className={styles.searchMessage}>Ищем пользователей…</p>
              ) : users.length ? users.map((person) => (
                <button
                  type="button"
                  className={styles.searchResult}
                  key={person.id || person.username}
                  role="option"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => openUser(person)}
                >
                  <Avatar src={person.avatar} name={person.displayName || person.username} size="sm" />
                  <span className={styles.searchUserInfo}>
                    <strong>{person.displayName || person.username}</strong>
                    <span>@{person.username}</span>
                  </span>
                </button>
              )) : (
                <p className={styles.searchMessage}>Пользователи не найдены</p>
              )}
            </div>
          )}
        </div>

        <div className={styles.actions}>
          <Button as={Link} to="/create" variant="secondary" size="sm" className={styles.createButton}>
            <span aria-hidden="true">＋</span>
            <span className={styles.createLabel}>Создать</span>
          </Button>

          {isAuthenticated ? (
            <>
              <Link className={styles.profileLink} to={`/profile/${encodeURIComponent(user.username)}`}>
                <Avatar src={user.avatar} name={user.displayName || user.username} size="sm" />
                <span>@{user.username}</span>
              </Link>
              <Button as={Link} to="/settings" variant="ghost" size="sm">Настройки</Button>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>Выйти</Button>
            </>
          ) : (
            <>
              <Button as={Link} to="/login" variant="ghost" size="sm" className={styles.loginButton}>Войти</Button>
              <Button as={Link} to="/register" size="sm" className={styles.registerButton}>Регистрация</Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
