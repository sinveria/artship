import { Link } from 'react-router-dom';
import { Card } from '../../../shared/ui';
import styles from './CollectionGrid.module.css';

export function CollectionGrid({ collections = [], emptyTitle = 'Пока нет коллекций', emptyText = 'Создай коллекцию, чтобы собирать в одном месте любимые работы.', onEdit, onDelete, isOwner = false }) {
  if (!collections.length) return <div className={styles.empty}><span>▧</span><h3>{emptyTitle}</h3><p>{emptyText}</p></div>;

  return <div className={styles.grid}>{collections.map((collection) => <Card key={collection.id} padding="none" className={styles.card}>
    <Link to={`/collection/${collection.id}`} className={styles.link}>
      <div className={styles.cover}>{collection.coverImage ? <img src={collection.coverImage} alt="" loading="lazy" /> : <span>▧</span>}{isOwner && <span className={styles.visibility}>{collection.isPublic ? 'Публичная' : 'Приватная'}</span>}</div>
      <div className={styles.info}><h3>{collection.title}</h3><p>{collection.description || 'Без описания'}</p><span>{collection.artCount} {collection.artCount === 1 ? 'работа' : 'работ'}</span></div>
    </Link>
    {isOwner && collection.title !== 'Понравившиеся' && <div className={styles.actions}><button type="button" onClick={() => onEdit?.(collection)}>Изменить</button><button type="button" onClick={() => onDelete?.(collection)}>Удалить</button></div>}
  </Card>)}</div>;
}
