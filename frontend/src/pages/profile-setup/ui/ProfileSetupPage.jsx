import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { Avatar, Button, Card, Input, Textarea } from '../../../shared/ui';
import styles from './ProfileSetupPage.module.css';

const SOCIAL_FIELDS = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
  { key: 'behance', label: 'Behance', placeholder: 'https://behance.net/username' },
  { key: 'dribbble', label: 'Dribbble', placeholder: 'https://dribbble.com/username' },
  { key: 'pinterest', label: 'Pinterest', placeholder: 'https://pinterest.com/username' },
  { key: 'telegram', label: 'Telegram', placeholder: 'https://t.me/username' },
];

function readImage(file, maxSize = 1100) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type.startsWith('image/')) return reject(new Error('Выберите файл изображения.'));
    if (file.size > 12 * 1024 * 1024) return reject(new Error('Изображение должно быть меньше 12 МБ.'));

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать изображение.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Не удалось открыть изображение.'));
      image.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function normalizeUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function validUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(normalizeUrl(value));
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

export function ProfileSetupPage() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    displayName: user?.displayName || user?.username || '',
    bio: user?.bio || '',
    location: user?.location || '',
    website: user?.website || '',
    socialLinks: {
      instagram: user?.socialLinks?.instagram || '',
      behance: user?.socialLinks?.behance || '',
      dribbble: user?.socialLinks?.dribbble || '',
      pinterest: user?.socialLinks?.pinterest || '',
      telegram: user?.socialLinks?.telegram || '',
    },
  });
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [cover, setCover] = useState(user?.cover || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm({
      displayName: user.displayName || user.username || '',
      bio: user.bio || '',
      location: user.location || '',
      website: user.website || '',
      socialLinks: Object.fromEntries(SOCIAL_FIELDS.map(({ key }) => [key, user.socialLinks?.[key] || ''])),
    });
    setAvatar(user.avatar || '');
    setCover(user.cover || '');
  }, [user]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updateSocial(key, value) {
    setForm((current) => ({ ...current, socialLinks: { ...current.socialLinks, [key]: value } }));
  }

  async function handleImage(event, type) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    const setBusy = type === 'avatar' ? setAvatarBusy : setCoverBusy;
    const setImage = type === 'avatar' ? setAvatar : setCover;
    setBusy(true);
    try {
      setImage(await readImage(file, type === 'avatar' ? 700 : 1500));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (form.displayName.trim().length < 2) {
      setError('Укажи имя длиной не менее двух символов.');
      return;
    }
    if (form.bio.length > 300) {
      setError('Описание должно быть не длиннее 300 символов.');
      return;
    }
    if (!validUrl(form.website) || SOCIAL_FIELDS.some(({ key }) => !validUrl(form.socialLinks[key]))) {
      setError('Проверь ссылки: укажи корректный адрес сайта или социальной сети.');
      return;
    }

    setSaving(true);
    try {
      const socialLinks = Object.fromEntries(
        SOCIAL_FIELDS.map(({ key }) => [key, normalizeUrl(form.socialLinks[key])]).filter(([, value]) => value)
      );
      const updated = await updateProfile({
        displayName: form.displayName.trim(),
        bio: form.bio.trim(),
        location: form.location.trim(),
        website: normalizeUrl(form.website),
        socialLinks,
        avatar,
        cover,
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
        <p>Добавь фотографию, расскажи о своём творчестве и оставь ссылки, чтобы другие могли тебя найти.</p>
      </div>

      <Card as="form" padding="none" className={styles.form} onSubmit={submit}>
        <section className={styles.section}>
          <div className={styles.sectionTitle}><span>01</span><div><h2>Внешний вид профиля</h2><p>Фото и обложка помогут сделать страницу узнаваемой.</p></div></div>
          <div className={styles.coverUpload}>
            {cover ? <img src={cover} alt="Предпросмотр обложки" /> : <div className={styles.coverPlaceholder}><span>✳</span><b>Обложка профиля</b><small>Широкое изображение</small></div>}
            <Button as="label" variant="secondary" size="sm" className={styles.uploadCoverButton}>
              {coverBusy ? 'Обрабатываем…' : 'Загрузить обложку'}
              <input type="file" accept="image/*" onChange={(event) => handleImage(event, 'cover')} />
            </Button>
            {cover && <Button className={styles.removeCover} variant="danger" size="sm" type="button" onClick={() => setCover('')}>Удалить</Button>}
          </div>
          <div className={styles.avatarRow}>
            <Avatar src={avatar} name={form.displayName || user.username} size="lg" className={styles.avatarPreview} />
            <div className={styles.avatarControls}>
              <b>Фотография профиля</b><p>Квадратное изображение, JPG или PNG.</p>
              <Button as="label" variant="secondary" size="sm" className={styles.uploadButton}>
                {avatarBusy ? 'Обрабатываем…' : 'Выбрать фото'}
                <input type="file" accept="image/*" onChange={(event) => handleImage(event, 'avatar')} />
              </Button>
              {avatar && <Button className={styles.removeButton} variant="ghost" size="sm" type="button" onClick={() => setAvatar('')}>Удалить фото</Button>}
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionTitle}><span>02</span><div><h2>Основная информация</h2><p>Эти данные увидят посетители твоей страницы.</p></div></div>
          <div className={styles.fields}>
            <Input className={styles.full} label="Имя или название студии" name="displayName" value={form.displayName} onChange={updateField} placeholder="Например, Анна Иванова" maxLength={60} required />
            <Textarea className={styles.full} label="О себе" name="bio" value={form.bio} onChange={updateField} placeholder="Расскажи, чем занимаешься, что тебя вдохновляет…" rows={4} maxLength={300} hint={`${form.bio.length}/300`} />
            <Input label="Город" name="location" value={form.location} onChange={updateField} placeholder="Например, Рига" maxLength={80} />
            <Input label="Личный сайт" name="website" value={form.website} onChange={updateField} placeholder="https://your-site.com" />
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionTitle}><span>03</span><div><h2>Социальные сети</h2><p>Добавь площадки, где можно посмотреть больше твоих работ.</p></div></div>
          <div className={styles.socialFields}>
            {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
              <Input key={key} label={label} type="url" value={form.socialLinks[key]} onChange={(event) => updateSocial(key, event.target.value)} placeholder={placeholder} />
            ))}
          </div>
        </section>

        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.footer}>
          <p>Все поля, кроме имени, необязательны. Их можно будет изменить позже.</p>
          <div>
            <Button type="button" variant="secondary" className={styles.cancel} onClick={() => navigate(user.profileCompleted ? `/profile/${encodeURIComponent(user.username)}` : '/')}>Отмена</Button>
            <Button type="submit" className={styles.save} loading={saving || avatarBusy || coverBusy}>{saving ? 'Сохраняем…' : user.profileCompleted ? 'Сохранить изменения' : 'Завершить настройку'}</Button>
          </div>
        </div>
      </Card>
    </main>
  );
}
