import { api } from '../../../shared/api/client';
import { normalizeUser } from '../../../features/auth/api/AuthApi';
import { followApi } from '../../follow/api/followApi';

export async function getProfileByUsername(username) {
  const normalized = decodeURIComponent(username || '').replace(/^@/, '').trim();
  if (!normalized) return null;

  try {
    const { data } = await api.get(`/api/users/username/${encodeURIComponent(normalized)}`);
    const profile = normalizeUser(data);
    try {
      const counts = await followApi.getCounts(profile.id);
      return { ...profile, followers: counts.followers, following: counts.following };
    } catch {
      return { ...profile, followers: 0, following: 0 };
    }
  } catch (error) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
}
