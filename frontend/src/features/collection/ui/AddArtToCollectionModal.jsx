import { useEffect, useState } from 'react';
import { collectionApi } from '../../../entities/collection/api/collectionApi';
import { useAuth } from '../../auth/model/AuthContext';
import { Button, Modal } from '../../../shared/ui';
import { CollectionFormModal } from './CollectionFormModal';
import styles from './AddArtToCollectionModal.module.css';

export function AddArtToCollectionModal({ open, onClose, artId }) {
  const { user } = useAuth();
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  async function loadCollections() {
    if (!user?.id) return;
    setLoading(true);
    try {
      const items = await collectionApi.getByUser(user.id);
      setCollections(items.filter((item) => item.title !== 'Понравившиеся'));
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Не удалось загрузить коллекции.');
    } finally { setLoading(false); }
  }

  useEffect(() => { if (open) { setError(''); loadCollections(); } }, [open, user?.id]);

  async function add(collection) {
    setSavingId(collection.id);
    setError('');
    try {
      await collectionApi.addArt(collection.id, artId);
      onClose?.();
    } catch (requestError) {
      setError(requestError?.response?.data?.error || requestError?.response?.data?.message || 'Не удалось добавить работу. Возможно, она уже есть в коллекции.');
    } finally { setSavingId(null); }
  }

  return (
    <>
      <Modal open={open} onClose={onClose} className={styles.modal} ariaLabelledBy="add-to-collection-title">
        <div className={styles.heading}><div><span className={styles.eyebrow}>ОРГАНИЗУЙ ВДОХНОВЕНИЕ</span><h2 id="add-to-collection-title">Добавить в коллекцию</h2></div><button type="button" className={styles.close} onClick={onClose} aria-label="Закрыть">×</button></div>
        {loading ? <p className={styles.state}>Загружаем коллекции…</p> : collections.length ? (
          <div className={styles.list}>{collections.map((collection) => <button type="button" className={styles.item} key={collection.id} onClick={() => add(collection)} disabled={savingId !== null}><span className={styles.cover}>{collection.coverImage ? <img src={collection.coverImage} alt="" /> : '▧'}</span><span className={styles.itemText}><strong>{collection.title}</strong><small>{collection.artCount} работ · {collection.isPublic ? 'Публичная' : 'Приватная'}</small></span><span className={styles.add}>{savingId === collection.id ? '…' : '+'}</span></button>)}</div>
        ) : <div className={styles.state}><h3>Пока нет коллекций</h3><p>Создай первую коллекцию, чтобы сохранять в неё интересные работы.</p></div>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.footer}><Button variant="secondary" onClick={onClose}>Закрыть</Button><Button onClick={() => setFormOpen(true)}>＋ Создать коллекцию</Button></div>
      </Modal>
      <CollectionFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={(created) => { setFormOpen(false); setCollections((items) => [created, ...items]); }} />
    </>
  );
}
