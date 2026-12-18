import { useEffect, useRef, useState } from 'react';
import { collectionApi } from '../../../entities/collection/api/collectionApi';
import { uploadImage } from '../../image-upload/api/uploadImage';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';
import { Button, Input, Modal, Textarea } from '../../../shared/ui';
import styles from './CollectionFormModal.module.css';

export function CollectionFormModal({ open, onClose, collection = null, onSaved }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [coverKey, setCoverKey] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setTitle(collection?.title || '');
    setDescription(collection?.description || '');
    setIsPublic(collection?.isPublic !== false);
    setCoverKey(collection?.coverImageKey || '');
    setCoverPreview(collection?.coverImage || '');
    setCoverFile(null);
    setError('');
  }, [open, collection]);

  async function submit(event) {
    event.preventDefault();
    if (!title.trim()) { setError('Укажи название коллекции.'); return; }
    setSaving(true);
    setError('');
    try {
      let imageKey = coverKey;
      if (coverFile) {
        const uploaded = await uploadImage(coverFile);
        imageKey = uploaded.key;
      }
      const payload = {
        title: title.trim(),
        description: description.trim(),
        isPublic,
        coverImageUrl: imageKey,
      };
      const saved = collection
        ? await collectionApi.update(collection.id, payload)
        : await collectionApi.create(payload);
      onSaved?.(saved);
      onClose?.();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.response?.data?.error || requestError.message || 'Не удалось сохранить коллекцию.');
    } finally {
      setSaving(false);
    }
  }

  function selectCover(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Выбери файл изображения.'); return; }
    if (file.size > 12 * 1024 * 1024) { setError('Размер обложки не должен превышать 12 МБ.'); return; }
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    setError('');
  }

  return (
    <Modal open={open} onClose={() => !saving && onClose?.()} className={styles.modal} ariaLabelledBy="collection-form-title" closeOnOverlay={!saving} closeOnEscape={!saving}>
      <form onSubmit={submit} className={styles.form}>
        <div className={styles.heading}>
          <div><span className={styles.eyebrow}>ТВОЯ БИБЛИОТЕКА</span><h2 id="collection-form-title">{collection ? 'Редактировать коллекцию' : 'Новая коллекция'}</h2></div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Закрыть">×</button>
        </div>
        <Input label="Название" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required placeholder="Например, Вдохновение для персонажей" />
        <Textarea label="Описание" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={500} placeholder="О чём эта коллекция?" />
        <div className={styles.coverField}>
          <div><strong>Обложка</strong><span>Необязательно</span></div>
          {coverPreview && <img src={coverPreview || getStorageImageUrl(coverKey)} alt="Обложка коллекции" />}
          <input ref={fileRef} type="file" accept="image/*" onChange={selectCover} hidden />
          <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>{coverPreview ? 'Заменить обложку' : 'Загрузить обложку'}</Button>
        </div>
        <label className={styles.visibility}>
          <span><strong>Публичная коллекция</strong><small>Её смогут увидеть другие пользователи</small></span>
          <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />
        </label>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}><Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Отмена</Button><Button type="submit" loading={saving}>{saving ? 'Сохраняем…' : collection ? 'Сохранить' : 'Создать коллекцию'}</Button></div>
      </form>
    </Modal>
  );
}
