import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { artApi } from '../../../entities/art/api/artApi';
import { recommendationApi } from '../../../entities/recommendation/api/recommendationApi';
import { uploadImage } from '../../../features/image-upload/api/uploadImage';
import { LikeButton } from '../../../features/like/ui/LikeButton';
import { AddArtToCollectionModal } from '../../../features/collection/ui/AddArtToCollectionModal';
import { getProfileByUsername } from '../../../entities/user/api/userApi';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { Avatar, Button, Card, Input, Modal, Textarea } from '../../../shared/ui';
import styles from './ArtPage.module.css';

const MAX_FILE_SIZE = 12 * 1024 * 1024;
const MAX_IMAGE_EDGE = 1800;


function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type.startsWith('image/')) return reject(new Error('Выбери файл изображения.'));
    if (file.size > MAX_FILE_SIZE) return reject(new Error('Размер изображения не должен превышать 12 МБ.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать изображение.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Не удалось открыть изображение.'));
      image.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('Браузер не смог обработать изображение.'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function ArtPage() {
  const { artId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const imageInput = useRef(null);
  const trackedViews = useRef(new Set());
  const [art, setArt] = useState(null);
  const [authorProfile, setAuthorProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [image, setImage] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [addToCollectionOpen, setAddToCollectionOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setArt(null);
    setAuthorProfile(null);
    setLoadError('');

    artApi.getById(decodeURIComponent(artId))
      .then(async (result) => {
        if (cancelled || !result) return;
        setArt(result);
        const isCurrentAuthor = user && (
          (result.authorId && String(result.authorId) === String(user.id))
          || result.author?.toLowerCase() === user.username?.toLowerCase()
        );
        if (isCurrentAuthor) {
          setAuthorProfile(user);
          return;
        }
        if (result.author) {
          const profile = await getProfileByUsername(result.author);
          if (!cancelled) setAuthorProfile(profile);
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setArt(null);
          const status = requestError?.response?.status || requestError?.status;
          setLoadError(status >= 500
            ? 'Сервер ArtShip вернул ошибку при загрузке публикации. Это не означает, что публикация удалена. Проверь backend logs.'
            : requestError?.message || 'Не удалось загрузить публикацию.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [artId, user]);

  const isOwner = Boolean(user && art && (
    (art.authorId && String(art.authorId) === String(user.id))
    || art.author?.toLowerCase() === user.username?.toLowerCase()
  ));
  const canManage = isOwner;
  const isPrivate = art?.isPublic === false || art?.visibility === 'private';

  useEffect(() => {
    if (!art?.id || !user?.id || isPrivate || isOwner) return;

    const viewKey = `${user.id}:${art.id}`;
    if (trackedViews.current.has(viewKey)) return;

    trackedViews.current.add(viewKey);
    recommendationApi.recordView(art.id).catch(() => {
      // Ошибка регистрации просмотра не должна мешать открытию публикации.
      trackedViews.current.delete(viewKey);
    });
  }, [art?.id, user?.id, isPrivate, isOwner]);

  const canView = !isPrivate || isOwner;
  const authorName = authorProfile?.displayName || art?.authorName || art?.author || 'Автор ArtShip';
  const authorUsername = art?.author || authorProfile?.username || '';
  const authorAvatar = authorProfile?.avatar || '';
  const tags = useMemo(() => Array.isArray(art?.tags) ? art.tags : [], [art]);

  function startEditing() {
    setTitle(art.title || '');
    setDescription(art.description || '');
    setTagsInput((art.tags || []).join(', '));
    setIsPublic(art.isPublic !== false && art.visibility !== 'private');
    setImage(art.image || '');
    setImageFile(null);
    setError('');
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setError('');
  }

  async function handleImageChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      setImage(await readImage(file));
      setImageFile(file);
    } catch (err) {
      setError(err.message || 'Не удалось загрузить изображение.');
    } finally {
      event.target.value = '';
    }
  }

  async function saveChanges(event) {
    event.preventDefault();
    setError('');
    if (title.trim().length < 2) return setError('Название должно содержать не менее двух символов.');
    if (!image) return setError('Добавь изображение публикации.');
    const normalizedTags = [...new Set(tagsInput.split(',').map((tag) => tag.trim().replace(/^#/, '').slice(0, 24)).filter(Boolean))].slice(0, 10);
    setSaving(true);
    try {
      let imageKey;
      if (imageFile) {
        const uploaded = await uploadImage(imageFile);
        imageKey = uploaded.key;
      }
      const updated = await artApi.update(art.id, {
        title: title.trim(),
        description: description.trim(),
        isPublic,
        tags: normalizedTags,
        ...(imageKey ? { imageKey } : {}),
      });
      setArt(updated);
      setEditing(false);
    } catch (err) {
      setError(err.message || 'Не удалось сохранить изменения.');
    } finally {
      setSaving(false);
    }
  }

  async function deletePublication() {
    setDeleting(true);
    setError('');
    try {
      await artApi.remove(art.id);
      navigate(`/profile/${encodeURIComponent(user.username)}`, { replace: true, state: { notice: 'Публикация удалена.' } });
    } catch (err) {
      setError(err.message || 'Не удалось удалить публикацию.');
      setDeleting(false);
    }
  }


  if (loading) {
    return <main className={styles.statePage}><div className={styles.loader} /><p>Загружаем публикацию…</p></main>;
  }

  if (!art) {
    return (
      <main className={styles.statePage}>
        <div className={styles.stateIcon}>⌕</div>
        <h1>{loadError ? 'Не удалось загрузить публикацию' : 'Публикация не найдена'}</h1>
        <p>{loadError || 'Возможно, работа была удалена или ссылка устарела.'}</p>
        <Button onClick={() => navigate("/")}>Вернуться в ленту</Button>
      </main>
    );
  }

  if (!canView) {
    return (
      <main className={styles.statePage}>
        <div className={styles.stateIcon}>◉</div>
        <h1>Это приватная публикация</h1>
        <p>Работу может просматривать только её автор.</p>
        <Button as={Link} to={`/profile/${encodeURIComponent(authorUsername)}`}>Перейти в профиль автора</Button>
      </main>
    );
  }


  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <Button type="button" variant="ghost" size="sm" className={styles.backButton} onClick={() => navigate(-1)}>← Назад</Button>
        <span>ПУБЛИКАЦИЯ</span>
      </div>

      <Card as="article" padding="none" className={styles.post}>
        <div className={styles.imagePanel}>
          <img className={styles.mainImage} src={art.image} alt={art.title || 'Работа автора'} />
        </div>

        <div className={styles.details}>
          <div className={styles.authorRow}>
            <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.authorAvatar} aria-label={`Открыть профиль ${authorName}`}>
              <Avatar src={authorAvatar} name={authorName} size="md" />
            </Link>
            <div className={styles.authorText}>
              <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.authorName}>{authorName}</Link>
              <Link to={`/profile/${encodeURIComponent(authorUsername)}`} className={styles.authorHandle}>@{authorUsername}</Link>
            </div>
            <Button as={Link} to={`/profile/${encodeURIComponent(authorUsername)}`} variant="secondary" size="sm" className={styles.profileLink}>Профиль автора <span>↗</span></Button>
          </div>

          {canManage && !editing && (
            <div className={styles.ownerActions}>
              <Button type="button" variant="secondary" size="sm" className={styles.editButton} onClick={startEditing}>✎ Редактировать</Button>
              <Button type="button" variant="danger" size="sm" className={styles.deleteButton} onClick={() => setConfirmDeleteOpen(true)} disabled={deleting}>{deleting ? 'Удаляем…' : 'Удалить публикацию'}</Button>
            </div>
          )}

          {editing ? (
            <form className={styles.editForm} onSubmit={saveChanges}>
              <div className={styles.editHeading}><div><span>РЕДАКТИРОВАНИЕ</span><h2>Изменить публикацию</h2></div><Button type="button" variant="ghost" size="sm" className={styles.cancelIcon} onClick={cancelEditing} aria-label="Закрыть редактирование">×</Button></div>
              <Input className={styles.editField} label="Название" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required />
              <Textarea className={styles.editField} label="Описание" value={description} onChange={(event) => setDescription(event.target.value)} rows={5} maxLength={1200} />
              <Input className={styles.editField} label="Теги" value={tagsInput} onChange={(event) => setTagsInput(event.target.value)} placeholder="иллюстрация, digitalart, concept" hint="Разделяй теги запятыми. До 10 тегов." />
              <div className={styles.editImageRow}><div><strong>Изображение</strong><small>Можно оставить текущее или заменить его.</small></div><Button type="button" variant="secondary" size="sm" className={styles.changeImageButton} onClick={() => imageInput.current?.click()}>Заменить</Button><input ref={imageInput} type="file" accept="image/*" onChange={handleImageChange} hidden /></div>
              {image && <img className={styles.editPreview} src={image} alt="Предпросмотр изображения" />}
              <label className={styles.visibilityToggle}><span><strong>Публичная публикация</strong><small>{isPublic ? 'Видна всем пользователям' : 'Видна только тебе'}</small></span><input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} /></label>
              {error && <p className={styles.editError} role="alert">{error}</p>}
              <div className={styles.editFooter}><Button type="button" variant="secondary" size="sm" className={styles.cancelButton} onClick={cancelEditing}>Отмена</Button><Button type="submit" size="sm" className={styles.submitButton} loading={saving}>{saving ? 'Сохраняем…' : 'Сохранить изменения'}</Button></div>
            </form>
          ) : (
            <>
              <div className={styles.content}>
                <h1>{art.title || 'Без названия'}</h1>
                {art.createdAt && <p className={styles.date}>{formatDate(art.createdAt)}</p>}
                {art.description && <p className={styles.description}>{art.description}</p>}
                {tags.length > 0 && <div className={styles.tags}>{tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
              </div>

              <div className={styles.footer}>
                <div className={styles.engagement}>
                  <LikeButton artId={art.id} initialCount={art.likes} />
                  <span>отметок нравится · лайк добавляет работу в «Сохранённое»</span>
                  {user && <Button type="button" variant="secondary" size="sm" onClick={() => setAddToCollectionOpen(true)}>＋ В коллекцию</Button>}
                </div>
              </div>
              <div className={styles.authorNote}>Работа опубликована на ArtShip.</div>
            </>
          )}
          {!editing && error && <p className={styles.inlineError} role="alert">{error}</p>}
        </div>
      </Card>

      <AddArtToCollectionModal open={addToCollectionOpen} onClose={() => setAddToCollectionOpen(false)} artId={art?.id} />

      <Modal
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleting) {
            setConfirmDeleteOpen(false);
            setError('');
          }
        }}
        className={styles.confirmModal}
        role="alertdialog"
        ariaLabelledBy="delete-art-title"
        ariaDescribedBy="delete-art-description"
        closeOnOverlay={!deleting}
        closeOnEscape={!deleting}
      >
        <div className={styles.confirmIcon} aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <path d="M17 8.5h14M10.5 13h27M18.5 19v16M29.5 19v16M14 13l1.7 26.2a3 3 0 0 0 3 2.8h10.6a3 3 0 0 0 3-2.8L34 13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M20 5.5h8a2 2 0 0 1 2 2v1H18v-1a2 2 0 0 1 2-2Z" fill="currentColor" opacity=".16"/>
          </svg>
        </div>
        <span className={styles.confirmEyebrow}>УПРАВЛЕНИЕ ПУБЛИКАЦИЕЙ</span>
        <h2 id="delete-art-title">Удалить публикацию?</h2>
        <p id="delete-art-description">
          «{art.title || 'Без названия'}» будет удалена из твоего профиля и ленты. Это действие нельзя отменить.
        </p>
        {error && <p className={styles.confirmError} role="alert">{error}</p>}
        <div className={styles.confirmActions}>
          <Button
            type="button"
            variant="secondary"
            className={styles.keepButton}
            onClick={() => { setConfirmDeleteOpen(false); setError(''); }}
            disabled={deleting}
          >
            Оставить
          </Button>
          <Button
            type="button"
            variant="danger"
            className={styles.confirmDeleteButton}
            onClick={deletePublication}
            disabled={deleting}
          >
            {deleting ? <><span className={styles.buttonSpinner} /> Удаляем…</> : 'Да, удалить'}
          </Button>
        </div>
      </Modal>
    </main>
  );
}
