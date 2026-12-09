import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { artApi } from '../../../entities/art/api/artApi';
import styles from './CreatePage.module.css';

const MAX_FILE_SIZE = 12 * 1024 * 1024;
const MAX_IMAGE_EDGE = 1800;
const CATEGORIES = ['Иллюстрация', 'Цифровое искусство', 'Фотография', 'Дизайн', 'Концепт-арт', '3D и дизайн', 'Графика', 'Другое'];

// Аналогичный подход уже используется в ProfileSetupPage: FileReader + canvas + JPEG data URL.
function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type.startsWith('image/')) return reject(new Error('Выбери файл изображения.'));
    if (file.size > MAX_FILE_SIZE) return reject(new Error('Размер исходного изображения не должен превышать 12 МБ.'));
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

export function CreatePage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [image, setImage] = useState('');
  const [imageName, setImageName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState([]);
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const dataUrl = await readImage(file);
      setImage(dataUrl);
      setImageName(file.name);
    } catch (err) {
      setError(err.message || 'Не удалось загрузить изображение.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  function addTag(value = tagInput) {
    const normalized = value.trim().replace(/^#/, '').slice(0, 24);
    if (!normalized) return;
    if (!tags.some((tag) => tag.toLowerCase() === normalized.toLowerCase())) {
      setTags((current) => [...current, normalized].slice(0, 10));
    }
    setTagInput('');
  }

  function handleTagKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag();
    }
    if (event.key === 'Backspace' && !tagInput && tags.length) setTags((current) => current.slice(0, -1));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!image) return setError('Добавь изображение работы.');
    if (title.trim().length < 2) return setError('Название должно содержать не менее двух символов.');
    setBusy(true);
    try {
      await artApi.create({
        title: title.trim(), description: description.trim(), image,
        author: user.username, authorId: user.id, authorName: user.displayName || user.username,
        category, tags, isPublic,
      });
      navigate(`/profile/${encodeURIComponent(user.username)}`, { state: { notice: 'Публикация сохранена.' } });
    } catch (err) {
      setError(err.message || 'Не удалось сохранить публикацию.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>ТВОЁ ТВОРЧЕСТВО</p><h1>Новая публикация</h1><p>Поделись работой и расскажи историю, которая за ней стоит.</p></div>
        <Link className={styles.backLink} to={`/profile/${encodeURIComponent(user.username)}`}>← Вернуться в профиль</Link>
      </div>

      <form className={styles.layout} onSubmit={submit}>
        <section className={styles.uploadPanel}>
          <div className={styles.sectionHeading}><span>01</span><div><h2>Изображение работы</h2><p>Выбери главное изображение публикации.</p></div></div>
          {image ? (
            <div className={styles.preview}>
              <img src={image} alt="Предпросмотр публикации" />
              <div className={styles.previewActions}><span title={imageName}>{imageName}</span><button type="button" onClick={() => { setImage(''); setImageName(''); }}>Удалить</button></div>
            </div>
          ) : (
            <button className={styles.dropzone} type="button" onClick={() => fileInput.current?.click()}>
              <span className={styles.uploadIcon}>↑</span><strong>Перетащи изображение сюда</strong><span>или нажми, чтобы выбрать файл</span><small>JPG, PNG, GIF, WEBP · до 12 МБ</small>
            </button>
          )}
          <input ref={fileInput} className={styles.hiddenInput} type="file" accept="image/*" onChange={handleFile} />
          {image && <button className={styles.changeImage} type="button" onClick={() => fileInput.current?.click()}>Заменить изображение</button>}
          <div className={styles.tip}><span>✳</span><p>Изображение будет оптимизировано и сохранено в браузере. Позже источник хранения можно будет заменить на API без изменения формы.</p></div>
        </section>

        <section className={styles.detailsPanel}>
          <div className={styles.sectionHeading}><span>02</span><div><h2>О публикации</h2><p>Добавь детали, чтобы работу было проще найти.</p></div></div>
          <label className={styles.field}>Название работы<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Например, Тихий город" maxLength={100} required /><small>{title.length}/100</small></label>
          <label className={styles.field}>Описание<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Расскажи о своей идее, процессе или инструментах…" rows={5} maxLength={1200} /><small>{description.length}/1200</small></label>
          <label className={styles.field}>Категория<select value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
          <div className={styles.field}><span className={styles.fieldLabel}>Теги</span><div className={styles.tagInput}><div className={styles.tagList}>{tags.map((tag) => <button type="button" key={tag} onClick={() => setTags((current) => current.filter((item) => item !== tag))}>#{tag} <span>×</span></button>)}<input value={tagInput} onChange={(event) => setTagInput(event.target.value)} onKeyDown={handleTagKeyDown} onBlur={() => tagInput.trim() && addTag()} placeholder={tags.length ? 'Добавить тег…' : 'Например, digitalart'} /></div></div><small>Нажми Enter, чтобы добавить тег. До 10 тегов.</small></div>
          <div className={styles.visibility}>
            <div><strong>Публичная публикация</strong><p>{isPublic ? 'Работу смогут увидеть другие пользователи.' : 'Работа будет видна только тебе.'}</p></div>
            <button type="button" role="switch" aria-checked={isPublic} className={`${styles.switch} ${isPublic ? styles.switchOn : ''}`} onClick={() => setIsPublic((value) => !value)}><span /></button>
          </div>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.formFooter}><p>Публикация сохранится в твоём профиле.</p><button className={styles.publishButton} type="submit" disabled={busy}>{busy ? 'Сохраняем…' : 'Опубликовать'} <span>↗</span></button></div>
        </section>
      </form>
    </main>
  );
}
