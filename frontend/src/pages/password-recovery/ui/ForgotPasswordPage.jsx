import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../../../entities/user/api/socialLinksApi';
import styles from './PasswordRecovery.module.css';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError(''); setStatus(''); setLoading(true);
    try {
      await requestPasswordReset(email.trim().toLowerCase());
      setStatus('Если аккаунт с такой почтой существует, инструкция по сбросу пароля отправлена.');
    } catch (err) {
      setError(err?.response?.data?.error || 'Не удалось отправить письмо. Попробуй позже.');
    } finally { setLoading(false); }
  }

  return <main className={styles.page}><section className={styles.card}>
    <h1>Восстановление пароля</h1>
    <p>Укажи почту аккаунта. Мы отправим ссылку для создания нового пароля.</p>
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>Электронная почта<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
      {error && <div className={styles.error} role="alert">{error}</div>}
      {status && <div className={styles.success} role="status">{status}</div>}
      <button className={styles.button} disabled={loading}>{loading ? 'Отправляем…' : 'Отправить ссылку'}</button>
    </form>
    <Link className={styles.link} to="/login">Вернуться ко входу</Link>
  </section></main>;
}
