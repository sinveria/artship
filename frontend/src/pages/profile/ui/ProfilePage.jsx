import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { getProfileByUsername } from '../../../entities/user/api/userApi';
import { mockArts } from '../../../shared/mocks/mockArts';
import { artApi } from '../../../entities/art/api/artApi';
import styles from './ProfilePage.module.css';

const SAVED_KEY = 'artship_mock_saved_arts';

function readSavedArts() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
  } catch {
    return [];
  }
}

function formatNumber(value) {
  return new Intl.NumberFormat('ru-RU').format(value || 0);
}

export function ProfilePage() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('works');
  const [savedIds] = useState(readSavedArts);
  const [localArts, setLocalArts] = useState([]);

  useEffect(() => {
    if (!profile?.isCurrentUser) return;
    artApi.getByAuthor(profile.username).then(setLocalArts).catch(() => setLocalArts([]));
  }, [profile]);

  const isOwnProfile = Boolean(user && user.username?.toLowerCase() === decodeURIComponent(username).toLowerCase());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    if (isOwnProfile) {
      const ownProfile = {
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        bio: user.bio || 'Пока здесь нет описания. Расскажи о себе и своём творчестве.',
        location: user.location || '',
        website: user.website || '',
        avatar: user.avatar || '',
        cover: user.cover || '',
        followers: user.followers || 0,
        following: user.following || 0,
        joinedAt: user.createdAt,
        isCurrentUser: true,
      };
      setProfile(ownProfile);
      setLoading(false);
      return () => { cancelled = true; };
    }

    getProfileByUsername(username)
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [username, user, isOwnProfile]);

  const arts = useMemo(() => {
    if (!profile) return [];
    if (profile.isCurrentUser) {
      const existing = mockArts.filter((art) => art.author.toLowerCase() === profile.username.toLowerCase());
      return [...localArts, ...existing];
    }
    return mockArts.filter((art) => profile.artIds?.includes(art.id));
  }, [profile, localArts]);

  const visibleArts = activeTab === 'saved'
    ? mockArts.filter((art) => savedIds.includes(art.id))
    : arts;

  if (loading) {
    return <main className={styles.statePage}><div className={styles.loader} /><p>Загружаем профиль…</p></main>;
  }

  if (!profile) {
    return (
      <main className={styles.statePage}>
        <div className={styles.notFoundIcon}>⌕</div>
        <h1>Профиль не найден</h1>
        <p>Проверь имя пользователя или вернись к ленте.</p>
        <Link to="/" className={styles.primaryButton}>На главную</Link>
      </main>
    );
  }

  const initials = (profile.displayName || profile.username).slice(0, 1).toUpperCase();

  return (
    <main className={styles.page}>
      <section className={styles.profileCard}>
        <div className={styles.cover}>
          {profile.cover && <img src={profile.cover} alt="" />}
          <div className={styles.coverTint} />
        </div>
        <div className={styles.profileMain}>
          <div className={styles.avatar}>
            {profile.avatar ? <img src={profile.avatar} alt={profile.displayName} /> : <span>{initials}</span>}
          </div>
          <div className={styles.profileActions}>
            {isOwnProfile && <button className={styles.primaryButton} type="button" onClick={() => navigate('/create')}>＋ Создать публикацию</button>}
            {isOwnProfile
              ? <button className={styles.secondaryButton} type="button" onClick={() => navigate('/profile-setup')}>Редактировать профиль</button>
              : <button className={styles.primaryButton} type="button" onClick={(event) => {
                  event.currentTarget.textContent = event.currentTarget.textContent === 'Подписаться' ? 'Вы подписаны' : 'Подписаться';
                }}>Подписаться</button>}
          </div>
          <div className={styles.identity}>
            <p className={styles.handle}>@{profile.username}</p>
            <h1>{profile.displayName || profile.username}</h1>
            <p className={styles.bio}>{profile.bio}</p>
            <div className={styles.meta}>
              {profile.location && <span><span aria-hidden="true">⌖</span>{profile.location}</span>}
              {profile.website && <a href={/^https?:\/\//i.test(profile.website) ? profile.website : `https://${profile.website}`} target="_blank" rel="noreferrer"><span aria-hidden="true">↗</span>{profile.website.replace(/^https?:\/\//i, '')}</a>}
              {profile.joinedAt && <span><span aria-hidden="true">◷</span>На ArtShip с {new Date(profile.joinedAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</span>}
            </div>
            {profile.socialLinks && Object.entries(profile.socialLinks).filter(([, value]) => value).length > 0 && (
              <div className={styles.socialLinks}>
                {Object.entries(profile.socialLinks).filter(([, value]) => value).map(([network, url]) => (
                  <a key={network} href={url} target="_blank" rel="noreferrer">{network.charAt(0).toUpperCase() + network.slice(1)} <span aria-hidden="true">↗</span></a>
                ))}
              </div>
            )}
          </div>
          <div className={styles.stats}>
            <div><strong>{formatNumber(arts.length)}</strong><span>публикаций</span></div>
            <Link to={`/profile/${profile.username}/connections?tab=followers`}><strong>{formatNumber(profile.followers)}</strong><span>подписчиков</span></Link>
            <Link to={`/profile/${profile.username}/connections?tab=following`}><strong>{formatNumber(profile.following)}</strong><span>подписок</span></Link>
          </div>
        </div>
      </section>

      <section className={styles.gallerySection}>
        <div className={styles.galleryHeading}>
          <div><p className={styles.eyebrow}>ТВОРЧЕСТВО</p><h2>Галерея работ</h2></div>
          <span className={styles.count}>{visibleArts.length} {visibleArts.length === 1 ? 'работа' : 'работ'}</span>
        </div>
        <div className={styles.tabs} role="tablist" aria-label="Разделы профиля">
          <button type="button" role="tab" aria-selected={activeTab === 'works'} className={activeTab === 'works' ? styles.activeTab : ''} onClick={() => setActiveTab('works')}>Публикации</button>
          {isOwnProfile && <button type="button" role="tab" aria-selected={activeTab === 'saved'} className={activeTab === 'saved' ? styles.activeTab : ''} onClick={() => setActiveTab('saved')}>Сохранённое</button>}
        </div>

        {visibleArts.length ? (
          <div className={styles.masonry}>
            {visibleArts.map((art) => (
              <article className={styles.artCard} key={art.id}>
                <Link to={`/art/${encodeURIComponent(art.id)}`} className={styles.artImageLink} aria-label={`Открыть публикацию «${art.title}»`}>
                  <div className={`${styles.artImage} ${styles[art.height || 'medium']}`}>
                    <img src={art.image} alt={art.title} loading="lazy" />
                  </div>
                </Link>
                <div className={styles.artInfo}>
                  <h3><Link to={`/art/${encodeURIComponent(art.id)}`}>{art.title}</Link></h3>
                  <span>♡ {formatNumber(art.likes)}</span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>{activeTab === 'saved' ? '♡' : '✳'}</span>
            <h3>{activeTab === 'saved' ? 'Пока ничего не сохранено' : 'Здесь пока тихо'}</h3>
            <p>{activeTab === 'saved' ? 'Сохраняй понравившиеся работы из ленты — они появятся здесь.' : isOwnProfile ? 'Твои будущие публикации будут отображаться в этой галерее.' : 'У этого автора пока нет опубликованных работ.'}</p>
            <Link to="/" className={styles.textLink}>Посмотреть ленту</Link>
          </div>
        )}
      </section>
      <p className={styles.mockNote}>Профиль и галерея работают на демонстрационных данных. Подключение API добавим позже.</p>
    </main>
  );
}
