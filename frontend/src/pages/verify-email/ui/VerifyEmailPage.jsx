import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card } from '../../../shared/ui';
import { resendVerificationEmail, verifyEmail } from '../../../features/auth/api/AuthApi';
import styles from './VerifyEmailPage.module.css';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const sent = params.get('sent') === '1';
  const email = params.get('email') || '';
  const [status, setStatus] = useState(token ? 'loading' : sent ? 'sent' : 'missing');
  const [message, setMessage] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmail(token)
      .then((result) => {
        if (!active) return;
        setStatus('success');
        setMessage(result?.message || 'Почта успешно подтверждена. Теперь можно войти в ArtShip.');
      })
      .catch((error) => {
        if (!active) return;
        setStatus('error');
        setMessage(error.message);
      });
    return () => { active = false; };
  }, [token]);

  async function resend() {
    if (!email || resending) return;
    setResending(true);
    setMessage('');
    try {
      const result = await resendVerificationEmail(email);
      setMessage(result?.message || 'Письмо отправлено повторно.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <main className={styles.page}>
      <Card as="section" padding="lg" className={styles.card}>
        {status === 'loading' && <><h1>Подтверждаем почту</h1><p>Проверяем ссылку...</p></>}
        {status === 'sent' && <>
          <h1>Проверьте почту</h1>
          <p>Мы отправили письмо со ссылкой для подтверждения регистрации{email ? ` на ${email}` : ''}.</p>
          <p>Перейдите по ссылке из письма, чтобы активировать аккаунт.</p>
          {email && <Button type="button" variant="secondary" onClick={resend} disabled={resending}>{resending ? 'Отправляем...' : 'Отправить письмо повторно'}</Button>}
          {message && <p role="status">{message}</p>}
        </>}
        {status === 'success' && <><h1>Почта подтверждена</h1><p>{message}</p></>}
        {status === 'error' && <><h1>Не удалось подтвердить почту</h1><p role="alert">{message}</p></>}
        {status === 'missing' && <><h1>Подтверждение почты</h1><p>Ссылка подтверждения отсутствует или некорректна.</p></>}
        <Link className={styles.login} to="/login">Перейти ко входу</Link>
      </Card>
    </main>
  );
}
