import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import styles from './Header.module.css';

const navItems = [
  { to: '/', label: 'Главная', icon: '⌂' },
  { to: '/collections', label: 'Коллекции', icon: '▤' },
];

export function Header() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  function submitSearch(event) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/?q=${encodeURIComponent(value)}` : '/');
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
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <form className={styles.search} onSubmit={submitSearch} role="search">
          <span className={styles.searchIcon} aria-hidden="true">⌕</span>
          <input
            aria-label="Поиск артов"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск вдохновения"
          />
          {query && <button type="button" className={styles.clear} onClick={() => setQuery('')} aria-label="Очистить поиск">×</button>}
        </form>

        <div className={styles.actions}>
          <Link className={styles.createButton} to="/create" title="Создать публикацию">
            <span aria-hidden="true">＋</span><span className={styles.createLabel}>Создать</span>
          </Link>
          <Link className={styles.loginButton} to="/login">Войти</Link>
          <Link className={styles.registerButton} to="/register">Регистрация</Link>
        </div>
      </div>
    </header>
  );
}
