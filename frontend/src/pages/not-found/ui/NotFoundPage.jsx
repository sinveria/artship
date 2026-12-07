import { Link } from 'react-router-dom';
export function NotFoundPage() {
  return <main className="page"><section className="panel"><h1>404</h1><p>Страница не найдена</p><Link to="/">На главную</Link></section></main>;
}
