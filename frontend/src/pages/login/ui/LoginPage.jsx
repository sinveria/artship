import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { Button, Card, Input } from '../../../shared/ui';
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
      navigate(result.user.profileCompleted
        ? (location.state?.from || `/profile/${encodeURIComponent(result.user.username)}`)
        : '/profile-setup', { replace: true });
    } catch (err) {
      setError(err.message || 'Не удалось войти. Проверьте данные.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <Card as="section" padding="lg" className={styles.card}>
        <div className={styles.heading}>
          <span className={styles.eyebrow}>СНОВА РАДЫ ВАС ВИДЕТЬ</span>
          <h1>Войти в ArtShip</h1>
          <p className={styles.subtitle}>Продолжайте собирать вдохновение и делиться творчеством.</p>
        </div>

        {location.state?.registered && (
          <p className={styles.success} role="status">Аккаунт создан. Войдите, чтобы настроить профиль.</p>
        )}

        <form className={styles.form} onSubmit={submit}>
          <Input
            label="Почта или имя пользователя"
            name="identifier"
            type="text"
            autoComplete="username"
            value={form.identifier}
            onChange={update}
            placeholder="you@example.com или artlover"
            required
          />
          <Input
            label="Пароль"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={update}
            placeholder="Введите пароль"
            required
          />
          {error && <p className={styles.error} role="alert">{error}</p>}
          <Button type="submit" fullWidth loading={loading} className={styles.submit}>
            {loading ? 'Входим…' : 'Войти'}
          </Button>
        </form>

        <p className={styles.switch}><Link to="/forgot-password">Забыли пароль?</Link></p>
        <p className={styles.switch}>Ещё нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
      </Card>
    </main>
  );
}
