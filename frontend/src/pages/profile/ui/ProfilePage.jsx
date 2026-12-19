import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../features/auth/model/AuthContext';
import { getProfileByUsername } from '../../../entities/user/api/userApi';
import { artApi } from '../../../entities/art/api/artApi';
import { followApi } from '../../../entities/follow/api/followApi';
import { getSocialLinks } from '../../../entities/user/api/socialLinksApi';
import { LikeButton } from '../../../features/like/ui/LikeButton';
import { collectionApi } from '../../../entities/collection/api/collectionApi';
import { CollectionGrid } from '../../../features/collection/ui/CollectionGrid';
import { CollectionFormModal } from '../../../features/collection/ui/CollectionFormModal';
import { Avatar, Button, Card } from '../../../shared/ui';
import styles from './ProfilePage.module.css';

function formatNumber(value) {
  return new Intl.NumberFormat('ru-RU').format(value || 0);
}

export function ProfilePage() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const validTabs = ['works', 'saved', 'collections'];
  const tabFromUrl = validTabs.includes(requestedTab) ? requestedTab : 'works';
  const [profile, setProfile] = useState(null);
  const [socialLinks, setSocialLinks] = useState([]);
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [followError, setFollowError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(tabFromUrl);
  const [arts, setArts] = useState([]);
  const [likedArts, setLikedArts] = useState([]);
  const [artsLoading, setArtsLoading] = useState(false);
  const [likedArtsLoading, setLikedArtsLoading] = useState(false);
  const [collections, setCollections] = useState([]);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  const [collectionFormOpen, setCollectionFormOpen] = useState(false);

  const isOwnProfile = Boolean(user && user.username?.toLowerCase() === decodeURIComponent(username).toLowerCase());
  const isPrivateProfile = Boolean(profile && !isOwnProfile && profile.isPublic === false);

  useEffect(() => {
    setActiveTab(tabFromUrl);
  }, [tabFromUrl]);

  function selectTab(tab) {
    setActiveTab(tab);
    const nextParams = new URLSearchParams(searchParams);
    if (tab === 'works') nextParams.delete('tab');
    else nextParams.set('tab', tab);
    setSearchParams(nextParams);
  }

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
        isPublic: user.isPublic ?? true,
      };
      setProfile(ownProfile);
      setLoading(false);
      return () => { cancelled = true; };
    }

    getProfileByUsername(username)
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .catch((requestError) => {
        // A user opened from Connections is known to exist. The profile endpoint
        // intentionally rejects private profiles, so render the private state
        // instead of treating this known account as a missing user.
        const connectionUser = location.state?.connectionUser;
        const cameFromConnections = connectionUser
          && String(connectionUser.username || '').toLowerCase() === String(username).toLowerCase();
        if (!cancelled && cameFromConnections && requestError?.response?.status === 400) {
          setProfile({
            id: connectionUser.id,
            username: connectionUser.username,
            displayName: connectionUser.displayName || connectionUser.username,
            isPublic: false,
          });
        } else if (!cancelled) {
          setProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [username, user, isOwnProfile, location.state]);

  useEffect(() => {
    if (!profile?.id || (!isOwnProfile && profile.isPublic === false)) {
      setSocialLinks([]);
      return undefined;
    }

    let cancelled = false;
    getSocialLinks(profile.id, { onlyVisible: !isOwnProfile })
      .then((items) => {
        if (!cancelled) setSocialLinks(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (!cancelled) setSocialLinks([]);
      });

    return () => { cancelled = true; };
  }, [profile?.id, isOwnProfile]);

  useEffect(() => {
    let cancelled = false;
    if (!user?.id || !profile?.id || isOwnProfile || profile.isPublic === false) {
      setIsFollowing(false);
      return () => { cancelled = true; };
    }

    followApi.isFollowing(profile.id)
      .then((value) => {
        if (!cancelled) setIsFollowing(value);
      })
      .catch(() => {
        if (!cancelled) setIsFollowing(false);
      });

    return () => { cancelled = true; };
  }, [user?.id, profile?.id, isOwnProfile]);

  async function toggleFollow() {
    if (!user) {
      navigate('/login', {
        state: { from: `/profile/${encodeURIComponent(username)}` },
      });
      return;
    }
    if (!profile?.id || followLoading) return;

    setFollowLoading(true);
    setFollowError('');
    const wasFollowing = isFollowing;

    // Optimistic update keeps the button and follower count responsive.
    setIsFollowing(!wasFollowing);
    setFollowCounts((current) => ({
      ...current,
      followers: Math.max(0, current.followers + (wasFollowing ? -1 : 1)),
    }));

    try {
      if (wasFollowing) {
        await followApi.unfollow(profile.id);
      } else {
        await followApi.follow(profile.id);
      }

      // Reconcile with the server's canonical counters after the mutation.
      const counts = await followApi.getCounts(profile.id);
      setFollowCounts({
        followers: Number(counts?.followers) || 0,
        following: Number(counts?.following) || 0,
      });
    } catch (error) {
      setIsFollowing(wasFollowing);
      setFollowCounts((current) => ({
        ...current,
        followers: Math.max(0, current.followers + (wasFollowing ? 1 : -1)),
      }));
      setFollowError(
        error?.response?.data?.message
          || error?.response?.data?.error
          || error?.message
          || 'Не удалось изменить подписку. Попробуйте ещё раз.',
      );
    } finally {
      setFollowLoading(false);
    }
  }

  useEffect(() => {
    if (!profile?.id || (!isOwnProfile && profile.isPublic === false)) {
      setArts([]);
      return undefined;
    }
    let cancelled = false;
    setArtsLoading(true);
    artApi.getByAuthor(profile.id)
      .then((items) => { if (!cancelled) setArts(items); })
      .catch(() => { if (!cancelled) setArts([]); })
      .finally(() => { if (!cancelled) setArtsLoading(false); });
    return () => { cancelled = true; };
  }, [profile?.id, profile?.isPublic, isOwnProfile]);

  useEffect(() => {
    if (!profile?.id || (!isOwnProfile && profile.isPublic === false)) { setCollections([]); return undefined; }
    let cancelled = false;
    setCollectionsLoading(true);
    collectionApi.getByUser(profile.id)
      .then((items) => { if (!cancelled) setCollections(items.filter((item) => item.title !== 'Понравившиеся')); })
      .catch(() => { if (!cancelled) setCollections([]); })
      .finally(() => { if (!cancelled) setCollectionsLoading(false); });
    return () => { cancelled = true; };
  }, [profile?.id, profile?.isPublic, isOwnProfile]);

  useEffect(() => {
    if (!isOwnProfile || !profile?.id) {
      setLikedArts([]);
      return undefined;
    }

    let cancelled = false;
    setLikedArtsLoading(true);
    artApi.getLikedByUser(profile.id)
      .then((items) => { if (!cancelled) setLikedArts(items); })
      .catch(() => { if (!cancelled) setLikedArts([]); })
      .finally(() => { if (!cancelled) setLikedArtsLoading(false); });

    return () => { cancelled = true; };
  }, [profile?.id, isOwnProfile]);

  useEffect(() => {
    if (!isOwnProfile || !profile?.id) return undefined;

    const handleLikeChange = (event) => {
      const { artId, liked } = event.detail || {};
      if (liked === false) {
        setLikedArts((current) => current.filter((item) => String(item.id) !== String(artId)));
      } else if (liked === true) {
        artApi.getLikedByUser(profile.id)
          .then((items) => setLikedArts(items))
          .catch(() => {});
      }
    };

    window.addEventListener('artship:like-change', handleLikeChange);
    return () => window.removeEventListener('artship:like-change', handleLikeChange);
  }, [profile?.id, isOwnProfile]);

  useEffect(() => {
    if (!profile?.id || (!isOwnProfile && profile.isPublic === false)) {
      setFollowCounts({ followers: 0, following: 0 });
      return undefined;
    }

    let cancelled = false;
    followApi.getCounts(profile.id)
      .then((counts) => {
        if (cancelled) return;
        setFollowCounts({
          followers: Number(counts?.followers) || 0,
          following: Number(counts?.following) || 0,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setFollowCounts({
          followers: Number(profile.followers) || 0,
          following: Number(profile.following) || 0,
        });
      });

    return () => { cancelled = true; };
  }, [profile?.id, profile?.followers, profile?.following, profile?.isPublic, isOwnProfile]);

  const visibleArts = activeTab === 'saved' ? likedArts : arts;
  const visibleArtsLoading = activeTab === 'saved' ? likedArtsLoading : artsLoading;

  if (loading) {
    return <main className={styles.statePage}><div className={styles.loader} /><p>Загружаем профиль…</p></main>;
  }

  if (!profile) {
    return (
      <main className={styles.statePage}>
        <div className={styles.notFoundIcon}>⌕</div>
        <h1>Профиль не найден</h1>
        <p>Проверь имя пользователя или вернись к ленте.</p>
        <Button as={Link} to="/">На главную</Button>
      </main>
    );
  }

  if (isPrivateProfile) {
    return (
      <main className={styles.page}>
        <section className={styles.privateProfile} aria-labelledby="private-profile-title">
          <div className={styles.privateProfileIcon} aria-hidden="true">⌑</div>
          <p className={styles.eyebrow}>ЗАКРЫТЫЙ ПРОФИЛЬ</p>
          <h1 id="private-profile-title">Профиль данного пользователя скрыт</h1>
          <p>Пользователь ограничил доступ к своей странице. Информация профиля, ссылки и галерея работ недоступны.</p>
          <Button as={Link} to="/">На главную</Button>
        </section>
      </main>
    );
  }

  const initials = (profile.displayName || profile.username).slice(0, 1).toUpperCase();

  return (
    <main className={styles.page}>
      <Card as="section" padding="none" className={styles.profileCard}>
        <div className={styles.cover}>
          {profile.cover && <img src={profile.cover} alt="" />}
          <div className={styles.coverTint} />
        </div>
        <div className={styles.profileMain}>
          <Avatar src={profile.avatar} name={profile.displayName || profile.username} size="xl" className={styles.avatar} />
          <div className={styles.profileActions}>
            {isOwnProfile && <Button onClick={() => navigate('/create')}>＋ Создать публикацию</Button>}
            {isOwnProfile
              ? <Button variant="secondary" onClick={() => navigate('/profile-setup')}>Редактировать профиль</Button>
              : <Button
                  type="button"
                  variant={isFollowing ? 'secondary' : 'primary'}
                  loading={followLoading}
                  disabled={followLoading || !profile.id}
                  aria-pressed={isFollowing}
                  onClick={toggleFollow}
                >
                  {isFollowing ? 'Вы подписаны' : 'Подписаться'}
                </Button>}
          </div>
          {followError && !isOwnProfile && <p role="alert" className={styles.followError}>{followError}</p>}
          <div className={styles.identity}>
            <p className={styles.handle}>@{profile.username}</p>
            <h1>{profile.displayName || profile.username}</h1>
            <p className={styles.bio}>{profile.bio}</p>
            <div className={styles.meta}>
              {profile.location && <span><span aria-hidden="true">⌖</span>{profile.location}</span>}
              {profile.website && <a href={/^https?:\/\//i.test(profile.website) ? profile.website : `https://${profile.website}`} target="_blank" rel="noreferrer"><span aria-hidden="true">↗</span>{profile.website.replace(/^https?:\/\//i, '')}</a>}
              {profile.joinedAt && <span><span aria-hidden="true">◷</span>На ArtShip с {new Date(profile.joinedAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</span>}
            </div>
            {socialLinks.length > 0 && (
              <div className={styles.socialLinks} aria-label="Социальные сети">
                {socialLinks.map((item) => {
                  const platformNames = {
                    TELEGRAM: 'Telegram',
                    VKONTAKTE: 'VKontakte',
                    YOUTUBE: 'YouTube',
                    TWITTER: 'Twitter',
                    TIKTOK: 'TikTok',
                  };
                  const platform = String(item.platform || '');
                  const label = platformNames[platform] || platform;
                  const rawUrl = String(item.url || '').trim();
                  if (!rawUrl) return null;
                  const href = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;

                  return (
                    <a
                      key={item.id || `${platform}-${rawUrl}`}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${label}${isOwnProfile && item.visible === false ? ', скрыта от других пользователей' : ''}`}
                    >
                      <span>{label}</span>
                      {isOwnProfile && item.visible === false && <span className={styles.privateSocial}>Скрыта</span>}
                      <span aria-hidden="true">↗</span>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
          <div className={styles.stats}>
            <div><strong>{formatNumber(arts.length)}</strong><span>публикаций</span></div>
            <Link to={`/profile/${profile.username}/connections?tab=followers`}><strong>{formatNumber(followCounts.followers)}</strong><span>подписчиков</span></Link>
            <Link to={`/profile/${profile.username}/connections?tab=following`}><strong>{formatNumber(followCounts.following)}</strong><span>подписок</span></Link>
          </div>
        </div>
      </Card>

      <section className={styles.gallerySection}>
        <div className={styles.galleryHeading}>
          <div><p className={styles.eyebrow}>ТВОРЧЕСТВО</p><h2>Галерея работ</h2></div>
          <span className={styles.count}>{visibleArts.length} {visibleArts.length === 1 ? 'работа' : 'работ'}</span>
        </div>
        <div className={styles.tabs} role="tablist" aria-label="Разделы профиля">
          <Button type="button" role="tab" variant="tab" aria-selected={activeTab === 'works'} onClick={() => selectTab('works')}>Публикации</Button>
          {isOwnProfile && <Button type="button" role="tab" variant="tab" aria-selected={activeTab === 'saved'} onClick={() => selectTab('saved')}>Сохранённое</Button>}
          <Button type="button" role="tab" variant="tab" aria-selected={activeTab === 'collections'} onClick={() => selectTab('collections')}>Коллекции</Button>
        </div>

        {activeTab === 'collections' ? (
          <div className={styles.collectionsPanel}>
            <div className={styles.collectionsHeading}><div><h3>{isOwnProfile ? 'Мои коллекции' : 'Коллекции'}</h3><p>{isOwnProfile ? 'Собирай работы по темам и настроению.' : 'Подборки работ этого автора.'}</p></div>{isOwnProfile && <Button onClick={() => setCollectionFormOpen(true)}>＋ Создать коллекцию</Button>}</div>
            {collectionsLoading ? <div className={styles.empty}><h3>Загружаем коллекции…</h3></div> : <CollectionGrid collections={collections} isOwner={isOwnProfile} emptyTitle={isOwnProfile ? 'Создай первую коллекцию' : 'Публичных коллекций пока нет'} emptyText={isOwnProfile ? 'Добавляй в неё работы, которые хочешь сохранить вместе.' : 'У этого автора пока нет публичных коллекций.'} />}
          </div>
        ) : visibleArtsLoading ? <div className={styles.empty}><h3>Загружаем {activeTab === 'saved' ? 'понравившиеся работы' : 'публикации'}…</h3></div> : visibleArts.length ? (
          <div className={styles.masonry}>
            {visibleArts.map((art) => (
              <Card
                as="article"
                padding="sm"
                className={styles.artCard}
                key={art.id}
              >
                <Link to={`/art/${encodeURIComponent(art.id)}`} className={styles.artCardLink} aria-label={`Открыть публикацию: ${art.title}`}>
                  <div className={`${styles.artImage} ${styles[art.height || 'medium']}`}>
                    <img src={art.image} alt={art.title} loading="lazy" />
                    {isOwnProfile && <span className={styles.artVisibility}>{art.isPublic === false ? 'Приватная' : 'Публичная'}</span>}
                  </div>
                </Link>
                <div className={styles.artInfo}>
                  <h3><Link to={`/art/${encodeURIComponent(art.id)}`}>{art.title}</Link></h3>
                  <LikeButton artId={art.id} initialCount={art.likes} compact />
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>{activeTab === 'saved' ? '♡' : '✳'}</span>
            <h3>{activeTab === 'saved' ? 'Пока нет понравившихся работ' : 'Здесь пока тихо'}</h3>
            <p>{activeTab === 'saved' ? 'Работы, которым ты поставишь лайк, появятся здесь.' : isOwnProfile ? 'Твои будущие публикации будут отображаться в этой галерее.' : 'У этого автора пока нет опубликованных работ.'}</p>
            <Link to="/" className={styles.textLink}>Посмотреть ленту</Link>
          </div>
        )}
      </section>
      <CollectionFormModal open={collectionFormOpen} onClose={() => setCollectionFormOpen(false)} onSaved={(saved) => setCollections((current) => [saved, ...current])} />
    </main>
  );
}
