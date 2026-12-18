import { api } from '../../../shared/api/client';
import { getProfileByUsername } from '../../../entities/user/api/userApi';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';

function normalizeConnectionUser(user) {
  if (!user) return null;

  const avatarValue = user.avatarUrl || user.avatarKey || user.avatar || '';

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    avatar: getStorageImageUrl(avatarValue),
    avatarKey: avatarValue,
    bio: user.bio || '',
  };
}

function getPageContent(response) {
  return Array.isArray(response?.content) ? response.content : [];
}

function mapFollowPage(page, relation) {
  return getPageContent(page)
    .map((item) => normalizeConnectionUser(item?.[relation]))
    .filter(Boolean);
}

/**
 * Loads both connection lists and both counters independently of the active tab.
 * Backend returns a Spring Page<FollowDto>; the related user is nested under
 * `follower` or `following`.
 */
export async function getConnections(username, currentUser, { tab = 'followers', query = '' } = {}) {
  const normalizedUsername = decodeURIComponent(username || '').replace(/^@/, '').trim();
  if (!normalizedUsername) return null;

  const isOwnProfile = currentUser?.username?.toLowerCase() === normalizedUsername.toLowerCase();
  const profile = isOwnProfile
    ? normalizeConnectionUser(currentUser)
    : normalizeConnectionUser(await getProfileByUsername(normalizedUsername));

  if (!profile?.id) return null;

  const params = { page: 0, size: 100 };
  const search = query.trim();

  const countRequest = api.get(`/api/follow/count/${profile.id}`);

  const [countsResponse, listResponse] = await Promise.all([
    countRequest,
    tab === 'followers'
      ? api.get(
          search
            ? `/api/follow/followers/${profile.id}/search`
            : `/api/follow/followers/${profile.id}`,
          { params: search ? { ...params, username: search.replace(/^@/, '') } : params },
        )
      : api.get(
          search
            ? `/api/follow/following/${profile.id}/search`
            : `/api/follow/following/${profile.id}`,
          { params: search ? { ...params, username: search.replace(/^@/, '') } : params },
        ),
  ]);

  const counts = countsResponse.data || {};
  const followers = tab === 'followers'
    ? mapFollowPage(listResponse.data, 'follower')
    : [];
  const following = tab === 'following'
    ? mapFollowPage(listResponse.data, 'following')
    : [];

  return {
    profile,
    followers,
    following,
    counts: {
      followers: Number(counts.followers || 0),
      following: Number(counts.following || 0),
    },
    isOwnProfile,
  };
}

export async function isFollowing(targetUserId) {
  if (!targetUserId) return false;
  const { data } = await api.get(`/api/follow/check/${targetUserId}`);
  return Boolean(data?.isFollowing);
}

export async function toggleFollow(targetUserId, currentlyFollowing) {
  if (!targetUserId) throw new Error('Не удалось определить пользователя.');

  if (currentlyFollowing) {
    await api.delete(`/api/follow/${targetUserId}`);
    return false;
  }

  await api.post(`/api/follow/${targetUserId}`);
  return true;
}
