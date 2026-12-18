import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../../../entities/user/api/socialLinksApi';
import styles from './PasswordRecovery.module.css';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError(''); setStatus('');
    if (!token) return setError('В ссылке отсутствует токен восстановления. Запроси новое письмо.');
    if (password.length < 8) return setError('Пароль должен содержать не менее 8 символов.');
    if (password !== repeat) return setError('Пароли не совпадают.');
    setLoading(true);
    try {
      await resetPassword(token, password);
      setStatus('Пароль успешно изменён. Теперь можно войти с новым паролем.');
      setPassword(''); setRepeat('');
    } catch (err) {
      setError(err?.response?.data?.error || 'Ссылка недействительна или срок её действия истёк.');
    } finally { setLoading(false); }
  }

  return <main className={styles.page}><section className={styles.card}>
    <h1>Новый пароль</h1>
    <p>Создай новый пароль для своего аккаунта ArtShip.</p>
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>Новый пароль<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></label>
      <label className={styles.field}>Повтори пароль<input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required autoComplete="new-password" /></label>
      {error && <div className={styles.error} role="alert">{error}</div>}
      {status && <div className={styles.success} role="status">{status}</div>}
      <button className={styles.button} disabled={loading || Boolean(status)}>{loading ? 'Сохраняем…' : 'Изменить пароль'}</button>
    </form>
    <Link className={styles.link} to="/login">Перейти ко входу</Link>
  </section></main>;
}
