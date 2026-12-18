import { api } from '../../../shared/api/client';

export async function getLikeCount(artId) {
  const { data } = await api.get(`/api/likes/art/${encodeURIComponent(artId)}/count`);
  return Number(data) || 0;
}

export async function getIsLiked(userId, artId) {
  if (!userId || !artId) return false;
  const { data } = await api.get(
    `/api/likes/user/${encodeURIComponent(userId)}/art/${encodeURIComponent(artId)}/exists`
  );
  return Boolean(data);
}

export async function addLike(userId, artId) {
  const { data } = await api.post(
    `/api/likes/user/${encodeURIComponent(userId)}/art/${encodeURIComponent(artId)}`
  );
  return data;
}

export async function removeLike(userId, artId) {
  await api.delete(
    `/api/likes/user/${encodeURIComponent(userId)}/art/${encodeURIComponent(artId)}`
  );
}
