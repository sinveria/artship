import { useState } from 'react';
import { Link } from 'react-router-dom';
import { login } from '../../../features/auth/api/AuthApi';

export function LoginPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [message, setMessage] = useState('');
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try {
      const result = await login(form);
      if (result.accessToken) localStorage.setItem('accessToken', result.accessToken);
      setMessage('Успешный вход');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось войти. Проверьте данные.');
    }
  }
  return <main className="page"><section className="panel">
    <h1>Вход</h1>
    <form onSubmit={submit}>
      <input name="username" placeholder="Имя пользователя" value={form.username} onChange={update} />
      <input name="email" type="email" placeholder="Email" value={form.email} onChange={update} />
      <input name="password" type="password" placeholder="Пароль" value={form.password} onChange={update} />
      <button type="submit">Войти</button>
    </form>
    <p>{message}</p><Link to="/">На главную</Link>
  </section></main>;
}
