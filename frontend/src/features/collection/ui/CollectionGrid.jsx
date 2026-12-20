import { Link } from 'react-router-dom';
import { Card } from '../../../shared/ui';
import styles from './CollectionGrid.module.css';

export function CollectionGrid({ collections = [], emptyTitle = 'Пока нет коллекций', emptyText = 'Создай коллекцию, чтобы собирать в одном месте любимые работы.', isOwner = false }) {
  if (!collections.length) return <div className={styles.empty}><span>▧</span><h3>{emptyTitle}</h3><p>{emptyText}</p></div>;

  return <div className={styles.grid}>{collections.map((collection) => <Card key={collection.id} padding="none" className={styles.card}>
    <Link to={`/collection/${collection.id}`} className={styles.link}>
      <div className={styles.cover}>{collection.coverImage ? <img src={collection.coverImage} alt="" loading="lazy" /> : <span>▧</span>}{isOwner && <span className={styles.visibility}>{collection.isPublic ? 'Публичная' : 'Приватная'}</span>}</div>
      <div className={styles.info}>
        <h3>{collection.title || 'Без названия'}</h3>
        <p>{collection.description || 'Без описания'}</p>
        <span>{Number(collection.artCount ?? collection.arts?.length ?? 0)} {Number(collection.artCount ?? collection.arts?.length ?? 0) === 1 ? 'работа' : 'работ'}</span>
      </div>
    </Link>
  </Card>)}</div>;
}
