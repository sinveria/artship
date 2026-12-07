import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getHealth } from '../../../shared/api/health';

export function HomePage() {
  const [status, setStatus] = useState('Проверка...');
  useEffect(() => {
    getHealth()
      .then((data) => setStatus(data.status === 'UP' ? 'Подключён' : 'Недоступен'))
      .catch(() => setStatus('Недоступен'));
  }, []);

  return (
    <main className="page">
      <section className="panel">
        <p className="eyebrow">ARTSHIP</p>
        <h1>ArtShip</h1>
        <p className="description">Frontend работает через Vite. Изменения в исходниках применяются автоматически.</p>
        <p>Backend: <strong>{status}</strong></p>
        <nav className="links"><Link to="/login">Войти</Link><Link to="/register">Регистрация</Link></nav>
      </section>
    </main>
  );
}
