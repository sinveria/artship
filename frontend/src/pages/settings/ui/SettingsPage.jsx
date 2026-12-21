import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { ImageUpload, useImageUpload } from '@/features/image-upload';
import { Modal } from '@/shared/ui/Modal/Modal';
import {
  getSocialLinks, getSocialPlatforms, replaceSocialLinks,
  requestPasswordReset,
} from '@/entities/user';
import styles from './SettingsPage.module.css';

const EMPTY_LINK = { platform: '', url: '', visible: true, displayOrder: 0 };

export function SettingsPage() {
  const { user, updateProfile, signOut, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const { upload, isUploading } = useImageUpload();
  const [form, setForm] = useState({
    displayName: user?.displayName || '',
    bio: user?.bio || '',
    avatarKey: user?.avatarKey || '',
    isPublic: user?.isPublic ?? true,
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [platforms, setPlatforms] = useState([]);
  const [links, setLinks] = useState([]);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // AuthContext restores the session asynchronously. Keep the form in sync
  // when the user arrives after the page has already mounted.
  useEffect(() => {
    if (!user) return;
    setForm({
      displayName: user.displayName || '',
      bio: user.bio || '',
      avatarKey: user.avatarKey || '',
      isPublic: user.isPublic ?? true,
    });
    setAvatarFile(null);
  }, [user?.id, user?.displayName, user?.bio, user?.avatarKey, user?.isPublic]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    Promise.all([getSocialPlatforms(), getSocialLinks(user.id, { onlyVisible: false })])
      .then(([available, current]) => {
        if (!active) return;
        setPlatforms(available);
        setLinks(current.map((item) => ({
          id: item.id,
          platform: item.platform,
          url: item.url,
          visible: item.visible,
          displayOrder: item.displayOrder ?? 0,
        })));
      })
      .catch((err) => { if (active) setError(err?.response?.data?.message || 'Не удалось загрузить социальные ссылки.'); })
      .finally(() => { if (active) setLoadingLinks(false); });
    return () => { active = false; };
  }, [user?.id]);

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
    if (!next) return;
    setLinks((current) => [...current, { ...EMPTY_LINK, platform: next.name, displayOrder: current.length }]);
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (form.displayName.trim().length < 2) {
      setError('Имя должно содержать не менее двух символов.');
      return;
    }
    setSaving(true);
    try {
      let avatarKey = form.avatarKey;
      if (avatarFile) {
        const uploaded = await upload(avatarFile);
        avatarKey = uploaded.key;
      }
      await updateProfile({
        displayName: form.displayName.trim(),
        bio: form.bio.trim(),
        avatarKey,
        isPublic: form.isPublic,
      });
      const cleanedLinks = links.filter((item) => item.url.trim()).map((item, index) => ({
        platform: item.platform,
        url: item.url.trim(),
        visible: Boolean(item.visible),
        displayOrder: index,
      }));
      await replaceSocialLinks(user.id, cleanedLinks);
      setMessage('Настройки профиля сохранены.');
      setAvatarFile(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Не удалось сохранить настройки.');
    } finally {
      setSaving(false);
    }
  }

  async function sendPasswordReset() {
    if (!user?.email) return;
    setError('');
    setMessage('');
    setSendingReset(true);
    try {
      await requestPasswordReset(user.email);
      setMessage(`Если для ${user.email} существует аккаунт, инструкция по сбросу пароля отправлена на почту.`);
    } catch (err) {
      setError(err?.response?.data?.error || 'Не удалось отправить письмо для сброса пароля.');
    } finally {
      setSendingReset(false);
    }
  }

  async function removeAccount() {
    if (deleteConfirmation.trim() !== user.username) return;
    setError('');
    setDeletingAccount(true);
    try {
      await deleteAccount();
      setDeleteModalOpen(false);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Не удалось удалить аккаунт.');
      setDeletingAccount(false);
    }
  }

  async function logout() {
    try {
      await signOut();
    } finally {
      navigate('/', { replace: true });
    }
  }

  if (!user) return null;

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>АККАУНТ ARTShip</p>
        <h1>Настройки профиля</h1>
        <p>Управляй информацией, приватностью и ссылками, которые видят другие пользователи.</p>
      </header>

      <form className={styles.panel} onSubmit={save}>
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <span>01</span><div><h2>Профиль</h2><p>Поля, которые backend разрешает изменять.</p></div>
          </div>
          <div className={styles.accountRow}>
            <ImageUpload
              value={form.avatarKey}
              file={avatarFile}
              onChange={(file) => setAvatarFile(file)}
              label="Фотография профиля"
              description="JPG, PNG или WebP · до 10 МБ"
            />
          </div>
          <label className={styles.field}>
            <span>Имя / название студии</span>
            <input name="displayName" value={form.displayName} onChange={updateField} maxLength={100} required />
          </label>
          <label className={styles.field}>
            <span>О себе</span>
            <textarea name="bio" value={form.bio} onChange={updateField} rows={5} maxLength={5000} />
            <small>{form.bio.length}/5000</small>
          </label>
          <div className={styles.readonlyGrid}>
            <label className={styles.field}><span>Имя пользователя</span><input value={`@${user.username}`} readOnly /></label>
            <label className={styles.field}><span>Электронная почта</span><input value={user.email || 'Не указана'} readOnly /></label>
          </div>
          <p className={styles.note}>Имя пользователя и почту текущий backend не предоставляет для редактирования.</p>
          <label className={styles.toggle}>
            <input type="checkbox" name="isPublic" checked={form.isPublic} onChange={updateField} />
            <span><b>Публичный профиль</b><small>Если отключить, профиль не будет доступен через публичные запросы backend.</small></span>
          </label>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <span>02</span><div><h2>Социальные сети</h2><p>Добавляй ссылки и выбирай, какие из них будут видны в профиле.</p></div>
          </div>
          {loadingLinks ? <p className={styles.note}>Загружаем ссылки…</p> : (
            <div className={styles.links}>
              {links.map((item, index) => (
                <div className={styles.linkRow} key={item.id || `${item.platform}-${index}`}>
                  <label className={styles.field}>
                    <span>Платформа</span>
                    <select value={item.platform} onChange={(e) => updateLink(index, { platform: e.target.value })}>
                      {platforms.filter((platform) => platform.name === item.platform || !links.some((other, otherIndex) => otherIndex !== index && other.platform === platform.name)).map((platform) => (
                        <option key={platform.name} value={platform.name}>{platform.displayName}</option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Ссылка</span>
                    <input value={item.url} onChange={(e) => updateLink(index, { url: e.target.value })} placeholder="https://…" />
                  </label>
                  <label className={styles.visibility}>
                    <input type="checkbox" checked={item.visible} onChange={(e) => updateLink(index, { visible: e.target.checked })} />
                    Видна всем
                  </label>
                  <button type="button" className={styles.removeLink} onClick={() => setLinks((current) => current.filter((_, i) => i !== index))}>Удалить</button>
                </div>
              ))}
              <button type="button" className={styles.addLink} onClick={addLink} disabled={links.length >= platforms.length || platforms.length === 0}>＋ Добавить социальную сеть</button>
            </div>
          )}
        </section>

        {error && <p className={styles.error} role="alert">{error}</p>}
        {message && <p className={styles.success} role="status">{message}</p>}
        <div className={styles.footer}>
          <Link to={`/profile/${encodeURIComponent(user.username)}`}>Вернуться в профиль</Link>
          <button type="submit" className={styles.primary} disabled={saving || isUploading || loadingLinks}>
            {isUploading ? 'Загружаем фото…' : saving ? 'Сохраняем…' : 'Сохранить настройки'}
          </button>
        </div>
      </form>

      <section className={styles.panel}>
        <div className={styles.sectionHeading}><span>03</span><div><h2>Безопасность</h2><p>Восстановление пароля выполняется через письмо на электронную почту.</p></div></div>
        <div className={styles.securityRow}>
          <div><b>Сбросить пароль</b><p>Отправим ссылку для создания нового пароля на {user.email || 'почту аккаунта'}.</p></div>
          <button type="button" className={styles.secondary} onClick={sendPasswordReset} disabled={sendingReset || !user.email}>{sendingReset ? 'Отправляем…' : 'Отправить письмо'}</button>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.sectionHeading}><span>04</span><div><h2>Сеанс</h2><p>Завершить текущий вход на этом устройстве.</p></div></div>
        <div className={styles.securityRow}>
          <div><b>Выйти из аккаунта</b><p>Сессия будет завершена, и ты вернёшься на главную страницу.</p></div>
          <button type="button" className={styles.danger} onClick={logout}>Выйти</button>
        </div>
      </section>

      <section className={`${styles.panel} ${styles.deletePanel}`}>
        <div className={styles.sectionHeading}><span>05</span><div><h2>Удаление аккаунта</h2><p>Безвозвратное удаление профиля и связанных с ним данных.</p></div></div>
        <div className={styles.securityRow}>
          <div><b>Удалить аккаунт ArtShip</b><p>Профиль и связанные данные будут удалены. Восстановить аккаунт будет невозможно.</p></div>
          <button type="button" className={styles.deleteButton} onClick={() => { setDeleteConfirmation(''); setDeleteModalOpen(true); }}>Удалить аккаунт</button>
        </div>
      </section>

      <Modal
        open={deleteModalOpen}
        onClose={() => !deletingAccount && setDeleteModalOpen(false)}
        className={styles.deleteModal}
        ariaLabelledBy="delete-account-title"
        ariaDescribedBy="delete-account-description"
        closeOnOverlay={!deletingAccount}
        closeOnEscape={!deletingAccount}
      >
        <div className={styles.modalBody}>
          <div className={styles.deleteIcon} aria-hidden="true">!</div>
          <h2 id="delete-account-title">Удалить аккаунт без возможности восстановления?</h2>
          <p id="delete-account-description">Это действие необратимо. Будут удалены ваш аккаунт и связанные с ним данные. Отменить удаление после подтверждения будет невозможно.</p>
          <label className={styles.confirmField}>
            <span>Для подтверждения введи свой username: <b>{user.username}</b></span>
            <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} placeholder={user.username} autoComplete="off" disabled={deletingAccount} />
          </label>
          <div className={styles.modalActions}>
            <button type="button" className={styles.cancelDelete} onClick={() => setDeleteModalOpen(false)} disabled={deletingAccount}>Отмена</button>
            <button type="button" className={styles.confirmDelete} onClick={removeAccount} disabled={deletingAccount || deleteConfirmation.trim() !== user.username}>
              {deletingAccount ? 'Удаляем…' : 'Удалить навсегда'}
            </button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
