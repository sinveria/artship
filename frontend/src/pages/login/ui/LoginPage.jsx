import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import styles from './AuthPage.module.css';

export function LoginPage() {
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await signIn(form);
      navigate(result.user.profileCompleted ? '/' : '/profile-setup', { replace: true });
    } catch (err) {
      setError(err.message || 'Не удалось войти. Проверьте данные.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <span className={styles.eyebrow}>СНОВА РАДЫ ВАС ВИДЕТЬ</span>
        <h1>Войти в ArtShip</h1>
        <p className={styles.subtitle}>Продолжайте собирать вдохновение и делиться творчеством.</p>
        {location.state?.registered && <p className={styles.success}>Аккаунт создан. Войдите, чтобы настроить профиль.</p>}
        <form className={styles.form} onSubmit={submit}>
          <label>Почта или имя пользователя
            <input name="identifier" autoComplete="username" value={form.identifier} onChange={update} placeholder="you@example.com" required />
          </label>
          <label>Пароль
            <input name="password" type="password" autoComplete="current-password" value={form.password} onChange={update} placeholder="Введите пароль" required />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.submit} type="submit" disabled={loading}>{loading ? 'Входим…' : 'Войти'}</button>
        </form>
        <p className={styles.switch}>Ещё нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
        <p className={styles.note}>Демо-режим: данные сохраняются только в этом браузере.</p>
      </section>
    </main>
  );
}
