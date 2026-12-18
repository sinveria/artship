import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button, Card } from '../../../shared/ui';
import { resendVerificationEmail } from '../../../features/auth/api/AuthApi';
import styles from './AuthPage.module.css';

export function VerificationSentPage() {
  const email = useLocation().state?.email || '';
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function resend() {
    if (!email) return;
    setLoading(true); setMessage(''); setError('');
    try {
      await resendVerificationEmail(email);
      setMessage('Письмо отправлено повторно. Проверьте входящие и папку «Спам».');
    } catch (err) {
      setError(err.message);
    } finally { setLoading(false); }
  }

  return <main className={styles.page}>
    <Card as="section" padding="lg" className={styles.card}>
      <div className={styles.heading}>
        <span className={styles.eyebrow}>ПОСЛЕДНИЙ ШАГ</span>
        <h1>Проверьте почту</h1>
        <p className={styles.subtitle}>Мы отправили ссылку для подтверждения{email ? <> на <strong>{email}</strong></> : ' на указанный адрес'}. Перейдите по ссылке из письма, чтобы активировать аккаунт.</p>
      </div>
      {message && <p className={styles.success} role="status">{message}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {email && <Button type="button" fullWidth loading={loading} onClick={resend}>{loading ? 'Отправляем…' : 'Отправить письмо повторно'}</Button>}
      <p className={styles.switch}>Уже подтвердили почту? <Link to="/login">Войти</Link></p>
    </Card>
  </main>;
}
