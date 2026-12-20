import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { collectionApi } from '@/entities/collection';
import { ArtCard } from '@/entities/art';
import { CollectionFormModal } from '@/features/collection';
import { useAuth } from '@/features/auth';
import { Button, Card, Modal, MasonryGrid } from '../../../shared/ui';
import styles from './CollectionPage.module.css';

export function CollectionPage() {
  const { collectionId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [collection, setCollection] = useState(null);
  const [arts, setArts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const isOwner = Boolean(user?.id && collection?.userId && String(user.id) === String(collection.userId));
  const sortedArts = [...arts].sort((a, b) => {
    const dateA = a.addedAt ? new Date(a.addedAt).getTime() : 0;
    const dateB = b.addedAt ? new Date(b.addedAt).getTime() : 0;

    return dateB - dateA;
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([collectionApi.getById(collectionId), collectionApi.getArts(collectionId)])
      .then(([details, items]) => {
        if (cancelled) return;
        setCollection(details);
        setArts(items);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setCollection(null);
          setArts([]);
          const status = requestError?.response?.status;
          setError(status === 403 ? 'Эта коллекция приватная.' : status === 404 ? 'Коллекция не найдена.' : 'Не удалось загрузить коллекцию.');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [collectionId]);

  async function removeArt() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await collectionApi.removeArt(collection.id, removeTarget.id);
      setArts((items) => items.filter((item) => String(item.id) !== String(removeTarget.id)));
      setCollection((current) => ({ ...current, artCount: Math.max(0, current.artCount - 1) }));
      setRemoveTarget(null);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Не удалось удалить работу из коллекции.');
    } finally { setRemoving(false); }
  }

  async function deleteCollection() {
    if (!window.confirm(`Удалить коллекцию «${collection.title}»?`)) return;
    try {
      await collectionApi.remove(collection.id);
      navigate(`/profile/${encodeURIComponent(collection.username || user?.username || '')}?tab=collections`);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Не удалось удалить коллекцию.');
    }
  }

  if (loading) return <main className={styles.state}><p>Загружаем коллекцию…</p></main>;
  if (!collection) return <main className={styles.state}><h1>{error || 'Коллекция недоступна'}</h1><Button as={Link} to="/">Вернуться в ленту</Button></main>;

  return <main className={styles.page}>
    <Link to={`/profile/${encodeURIComponent(collection.username)}?tab=collections`} className={styles.back}>← Назад к коллекциям</Link>
    <Card padding="none" className={styles.hero}>
      <div className={styles.cover}>{collection.coverImage ? <img src={collection.coverImage} alt="" /> : <span>▧</span>}</div>
      <div className={styles.details}>
        <span className={styles.eyebrow}>КОЛЛЕКЦИЯ · {collection.isPublic ? 'ПУБЛИЧНАЯ' : 'ПРИВАТНАЯ'}</span>
        <h1>{collection.title}</h1>
        {collection.description && <p>{collection.description}</p>}
        <div className={styles.meta}><span>{arts.length} {arts.length === 1 ? 'работа' : 'работ'}</span><span>Автор: @{collection.username}</span></div>
        {isOwner && collection.title !== 'Понравившиеся' && <div className={styles.ownerActions}><Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>Изменить коллекцию</Button><Button variant="danger" size="sm" onClick={deleteCollection}>Удалить коллекцию</Button></div>}
      </div>
    </Card>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {arts.length ? <MasonryGrid className={styles.gallery}>{sortedArts.map((art) =>
      <ArtCard
        key={art.id}
        art={art}
        variant="profile"
        topAction={isOwner ? (
          <button
            type="button"
            className={styles.removeArt}
            onClick={() => setRemoveTarget(art)}
            aria-label={`Убрать «${art.title || 'Без названия'}» из коллекции`}
            title="Убрать из коллекции"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5" />
            </svg>
          </button>
        ) : null}
      />
    )}</MasonryGrid> : <div className={styles.empty}><span>▧</span><h2>В коллекции пока нет работ</h2><p>{isOwner ? 'Добавляй понравившиеся публикации со страницы арта.' : 'Автор пока не добавил сюда публикации.'}</p></div>}
    <CollectionFormModal
      open={editOpen}
      collection={collection}
      onClose={() => setEditOpen(false)}
      onSaved={(saved) => setCollection((current) => ({ ...current, ...saved, id: current.id, userId: saved?.userId ?? current.userId, username: saved?.username || current.username, artCount: current.artCount }))}
    />
    <Modal open={Boolean(removeTarget)} onClose={() => !removing && setRemoveTarget(null)} className={styles.confirm} ariaLabelledBy="remove-collection-art-title">
      <h2 id="remove-collection-art-title">Убрать работу?</h2><p>«{removeTarget?.title}» будет удалена только из этой коллекции. Сама публикация останется на ArtShip.</p>
      <div className={styles.confirmActions}><Button variant="secondary" onClick={() => setRemoveTarget(null)} disabled={removing}>Отмена</Button><Button variant="danger" onClick={removeArt} loading={removing}>Убрать</Button></div>
    </Modal>
  </main>;
}
