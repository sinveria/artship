import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { ImageUpload } from '../../../features/image-upload/ui/ImageUpload';
import { useImageUpload } from '../../../features/image-upload/model/useImageUpload';
import { Button, Card, Input, Textarea } from '../../../shared/ui';
import { getSocialLinks, getSocialPlatforms, replaceSocialLinks } from '../../../entities/user/api/socialLinksApi';
import styles from './ProfileSetupPage.module.css';

export function ProfileSetupPage() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    displayName: user?.displayName || user?.username || '',
    bio: user?.bio || '',
    avatarKey: user?.avatarKey || '',
    isPublic: user?.isPublic ?? true,
  });
  const [platforms, setPlatforms] = useState([]);
  const [links, setLinks] = useState([]);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [savedMessage, setSavedMessage] = useState('');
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
      isPublic: user.isPublic ?? true,
    });
    setAvatarFile(null);
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    Promise.all([getSocialPlatforms(), getSocialLinks(user.id, { onlyVisible: false })])
      .then(([available, current]) => {
        if (!active) return;
        setPlatforms(available);
        setLinks(current.map((item) => ({
          id: item.id, platform: item.platform, url: item.url,
          visible: item.visible, displayOrder: item.displayOrder ?? 0,
        })));
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Не удалось загрузить социальные ссылки.');
      })
      .finally(() => { if (active) setLoadingLinks(false); });
    return () => { active = false; };
  }, [user?.id]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  function updateField(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  }

  function updateLink(index, changes) {
    setLinks((current) => current.map((item, i) => i === index ? { ...item, ...changes } : item));
  }

  function addLink() {
    const used = new Set(links.map((item) => item.platform));
    const next = platforms.find((item) => !used.has(item.name));
    if (next) setLinks((current) => [...current, {
      platform: next.name, url: '', visible: true, displayOrder: current.length,
    }]);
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
        isPublic: form.isPublic,
      });
      const cleanedLinks = links.filter((item) => item.url.trim()).map((item, index) => ({
        platform: item.platform, url: item.url.trim(),
        visible: Boolean(item.visible), displayOrder: index,
      }));
      await replaceSocialLinks(user.id, cleanedLinks);
      setSavedMessage('Изменения профиля сохранены.');
      setTimeout(() => navigate(`/profile/${encodeURIComponent(updated.username)}`, { replace: true }), 500);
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
          <label className={styles.visibilityToggle}>
            <span><strong>Публичный профиль</strong><small>Если отключить, профиль не будет доступен через публичные запросы backend.</small></span>
            <input type="checkbox" name="isPublic" checked={form.isPublic} onChange={updateField} />
          </label>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionTitle}>
            <span>03</span><div><h2>Социальные сети</h2><p>Добавляй ссылки и выбирай, какие из них будут видны в профиле.</p></div>
          </div>
          {loadingLinks ? <p>Загружаем ссылки…</p> : (
            <div className={styles.socialFields}>
              {links.map((item, index) => (
                <div className={styles.socialRow} key={item.id || `${item.platform}-${index}`}>
                  <label><span>Платформа</span>
                    <select value={item.platform} onChange={(event) => updateLink(index, { platform: event.target.value })}>
                      {platforms.filter((platform) => platform.name === item.platform || !links.some((other, otherIndex) => otherIndex !== index && other.platform === platform.name)).map((platform) => (
                        <option key={platform.name} value={platform.name}>{platform.displayName}</option>
                      ))}
                    </select>
                  </label>
                  <label><span>Ссылка</span><input value={item.url} onChange={(event) => updateLink(index, { url: event.target.value })} placeholder="https://…" /></label>
                  <label className={styles.socialVisibility}><input type="checkbox" checked={item.visible} onChange={(event) => updateLink(index, { visible: event.target.checked })} /> Видна всем</label>
                  <button type="button" className={styles.removeSocial} onClick={() => setLinks((current) => current.filter((_, i) => i !== index))}>Удалить</button>
                </div>
              ))}
              <button type="button" className={styles.addSocial} onClick={addLink} disabled={links.length >= platforms.length || platforms.length === 0}>＋ Добавить социальную сеть</button>
            </div>
          )}
        </section>

        {error && <p className={styles.error} role="alert">{error}</p>}
        {savedMessage && <p className={styles.success} role="status">{savedMessage}</p>}
        <div className={styles.footer}>
          <p>Имя обязательно. Описание и фотографию можно добавить позже.</p>
          <div>
            <Button type="button" variant="secondary" className={styles.cancel}
              onClick={() => navigate(user.profileCompleted ? `/profile/${encodeURIComponent(user.username)}` : '/')}>Отмена</Button>
            <Button type="submit" className={styles.save} loading={saving || avatarUploading || loadingLinks}>
              {avatarUploading ? 'Загружаем фото…' : saving ? 'Сохраняем…' : user.profileCompleted ? 'Сохранить изменения' : 'Завершить настройку'}
            </Button>
          </div>
        </div>
      </Card>
    </main>
  );
}
