import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { ImageUpload } from '../../../features/image-upload/ui/ImageUpload';
import { useImageUpload } from '../../../features/image-upload/model/useImageUpload';
import { Button, Card, Input, Textarea } from '../../../shared/ui';
import styles from './ProfileSetupPage.module.css';

export function ProfileSetupPage() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    displayName: user?.displayName || user?.username || '',
    bio: user?.bio || '',
    avatarKey: user?.avatarKey || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const { upload, isUploading: avatarUploading } = useImageUpload();

  useEffect(() => {
    if (!user) return;
    setForm({
      displayName: user.displayName || user.username || '',
      bio: user.bio || '',
      avatarKey: user.avatarKey || '',
    });
    setAvatarFile(null);
  }, [user]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (form.displayName.trim().length < 2) {
      setError('Укажи имя длиной не менее двух символов.');
      return;
    }
    if (form.displayName.trim().length > 100) {
      setError('Имя не должно превышать 100 символов.');
      return;
    }
    if (form.bio.length > 5000) {
      setError('Описание должно быть не длиннее 5000 символов.');
      return;
    }
    setSaving(true);
    try {
      let avatarKey = form.avatarKey;
      if (avatarFile) {
        const uploadedImage = await upload(avatarFile);
        avatarKey = uploadedImage.key;
      }
      const updated = await updateProfile({
        displayName: form.displayName.trim(),
        bio: form.bio.trim(),
        avatarKey,
      });
      navigate(`/profile/${encodeURIComponent(updated.username)}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Не удалось сохранить профиль.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <p className={styles.eyebrow}>ДАВАЙ ПОЗНАКОМИМСЯ</p>
        <h1>{user.profileCompleted ? 'Настроить профиль' : 'Расскажи о себе'}</h1>
        <p>Добавь фотографию и расскажи о своём творчестве. Эти данные будут сохранены в твоём профиле.</p>
      </div>

      <Card as="form" padding="none" className={styles.form} onSubmit={submit}>
        <section className={styles.section}>
          <div className={styles.sectionTitle}>
            <span>01</span>
            <div>
              <h2>Фотография профиля</h2>
              <p>Выбери изображение с устройства. Оно загрузится в хранилище ArtShip.</p>
            </div>
          </div>
          <ImageUpload
            value={form.avatarKey}
            file={avatarFile}
            onChange={(file) => {
              setAvatarFile(file);
              if (!file) setForm((current) => ({ ...current, avatarKey: '' }));
            }}
            label="Аватар профиля"
            description="JPG, PNG или WebP · до 10 МБ"
            className={styles.profileImageUpload}
          />
        </section>

        <section className={styles.section}>
          <div className={styles.sectionTitle}>
            <span>02</span>
            <div>
              <h2>Основная информация</h2>
              <p>Эти данные будут видны на странице профиля.</p>
            </div>
          </div>
          <div className={styles.fields}>
            <Input className={styles.full} label="Имя или название студии" name="displayName"
              value={form.displayName} onChange={updateField} placeholder="Например, Анна Иванова"
              maxLength={100} required />
            <Textarea className={styles.full} label="О себе" name="bio" value={form.bio}
              onChange={updateField} placeholder="Расскажи, чем занимаешься, что тебя вдохновляет…"
              rows={5} maxLength={5000} hint={`${form.bio.length}/5000`} />
          </div>
        </section>

        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.footer}>
          <p>Имя обязательно. Описание и фотографию можно добавить позже.</p>
          <div>
            <Button type="button" variant="secondary" className={styles.cancel}
              onClick={() => navigate(user.profileCompleted ? `/profile/${encodeURIComponent(user.username)}` : '/')}>Отмена</Button>
            <Button type="submit" className={styles.save} loading={saving || avatarUploading}>
              {avatarUploading ? 'Загружаем фото…' : saving ? 'Сохраняем…' : user.profileCompleted ? 'Сохранить изменения' : 'Завершить настройку'}
            </Button>
          </div>
        </div>
      </Card>
    </main>
  );
}
