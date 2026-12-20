import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';

export function normalizeUser(user) {
  if (!user) return null;

  return {
    id: user.id,
    username: user.username,
    email: user.email || '',
    displayName: user.displayName || user.username,
    avatarKey: user.avatarUrl || user.avatarKey || '',
    avatar: getStorageImageUrl(user.avatarUrl || user.avatar || ''),
    bio: user.bio || '',
    isPublic: user.isPublic ?? true,
    createdAt: user.createdAt || null,
    profileCompleted: Boolean(user.displayName || user.avatarUrl || user.bio),
    userRole: user.userRole,
  };
}
