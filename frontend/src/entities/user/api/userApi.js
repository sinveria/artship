import { api } from '../../../shared/api/client';
import { normalizeUser } from '../../../features/auth/api/AuthApi';

export async function getProfileByUsername(username) {
  const normalized = decodeURIComponent(username || '').replace(/^@/, '').trim();
  if (!normalized) return null;

  try {
    const { data } = await api.get(`/api/users/username/${encodeURIComponent(normalized)}`);
    return normalizeUser(data);
  } catch (error) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
}
