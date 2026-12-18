import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { Avatar, Button } from '../../../shared/ui';
import styles from './Header.module.css';

const navItems = [
  { to: '/', label: 'Главная', icon: '⌂' },
];

export function Header() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { user, isAuthenticated, signOut } = useAuth();

  function submitSearch(event) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/?q=${encodeURIComponent(value)}` : '/');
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

        <form className={styles.search} onSubmit={submitSearch} role="search">
          <span className={styles.searchIcon} aria-hidden="true">⌕</span>
          <input
            aria-label="Поиск артов"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск вдохновения"
          />
          {query && (
            <button type="button" className={styles.clear} onClick={() => setQuery('')} aria-label="Очистить поиск">
              ×
            </button>
          )}
        </form>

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
