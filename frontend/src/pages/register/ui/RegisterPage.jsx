import { useState } from 'react';
import { Link } from 'react-router-dom';
import { register } from '../../../features/auth/api/AuthApi';

export function RegisterPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [message, setMessage] = useState('');
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try { await register(form); setMessage('Аккаунт создан. Проверьте почту для подтверждения.'); }
    catch (error) { setMessage(error.response?.data?.message || 'Ошибка регистрации'); }
  }
  return <main className="page"><section className="panel">
    <h1>Регистрация</h1>
    <form onSubmit={submit}>
      <input name="username" placeholder="Имя пользователя" value={form.username} onChange={update} required />
      <input name="email" type="email" placeholder="Email" value={form.email} onChange={update} required />
      <input name="password" type="password" placeholder="Пароль" value={form.password} onChange={update} required />
      <button type="submit">Зарегистрироваться</button>
    </form>
    <p>{message}</p><Link to="/">На главную</Link>
  </section></main>;
}
