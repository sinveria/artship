import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import styles from './AuthPage.module.css';

export function RegisterPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();
  const navigate = useNavigate();

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Пароль должен содержать не менее 6 символов.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setLoading(true);
    try {
      await signUp({ username: form.username, email: form.email, password: form.password });
      navigate('/login', { state: { registered: true } });
    } catch (err) {
      setError(err.message || 'Не удалось создать аккаунт.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <span className={styles.eyebrow}>ТВОЁ ТВОРЧЕСКОЕ ПРОСТРАНСТВО</span>
        <h1>Создать аккаунт</h1>
        <p className={styles.subtitle}>Присоединяйся к сообществу художников и собирай идеи в одном месте.</p>
        <form className={styles.form} onSubmit={submit}>
          <label>Имя пользователя
            <input name="username" autoComplete="username" value={form.username} onChange={update} placeholder="Например, artlover" minLength={3} required />
          </label>
          <label>Электронная почта
            <input name="email" type="email" autoComplete="email" value={form.email} onChange={update} placeholder="you@example.com" required />
          </label>
          <label>Пароль
            <input name="password" type="password" autoComplete="new-password" value={form.password} onChange={update} placeholder="Не менее 6 символов" minLength={6} required />
          </label>
          <label>Повтори пароль
            <input name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={update} placeholder="Повтори пароль" required />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.submit} type="submit" disabled={loading}>{loading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}</button>
        </form>
        <p className={styles.switch}>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
        <p className={styles.note}>Демо-режим: подтверждение почты пока отключено.</p>
      </section>
    </main>
  );
}
