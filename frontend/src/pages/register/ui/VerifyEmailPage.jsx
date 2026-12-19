import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card } from '../../../shared/ui';
import { verifyEmail } from '../../../features/auth/api/AuthApi';
import styles from './AuthPage.module.css';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('Подтверждаем электронную почту…');

  useEffect(() => {
    let active = true;
    if (!token) {
      setStatus('error');
      setMessage('В ссылке отсутствует токен подтверждения. Откройте ссылку из письма полностью.');
      return () => { active = false; };
    }
    verifyEmail(token).then((result) => {
      if (active) { setStatus('success'); setMessage(result?.message || 'Электронная почта подтверждена. Теперь можно войти.'); }
    }).catch((error) => {
      if (active) { setStatus('error'); setMessage(error.message); }
    });
    return () => { active = false; };
  }, [token]);

  return <main className={styles.page}>
    <Card as="section" padding="lg" className={styles.card}>
      <div className={styles.heading}>
        <span className={styles.eyebrow}>ПОДТВЕРЖДЕНИЕ ПОЧТЫ</span>
        <h1>{status === 'loading' ? 'Проверяем ссылку' : status === 'success' ? 'Почта подтверждена' : 'Не удалось подтвердить почту'}</h1>
        <p className={status === 'error' ? styles.error : styles.subtitle} role={status === 'error' ? 'alert' : 'status'}>{message}</p>
      </div>
      {status !== 'loading' && <Button as={Link} to="/login" fullWidth>{status === 'success' ? 'Перейти ко входу' : 'К странице входа'}</Button>}
    </Card>
  </main>;
}
