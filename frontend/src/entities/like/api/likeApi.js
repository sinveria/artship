import { api } from '../../../shared/api/client';

export const likeApi = {
  async add(userId, artId) {
    const { data } = await api.post(
      `/api/likes/user/${encodeURIComponent(userId)}/art/${encodeURIComponent(artId)}`
    );
    return data;
  },

  async remove(userId, artId) {
    await api.delete(
      `/api/likes/user/${encodeURIComponent(userId)}/art/${encodeURIComponent(artId)}`
    );
  },

  async exists(userId, artId) {
    const { data } = await api.get(
      `/api/likes/user/${encodeURIComponent(userId)}/art/${encodeURIComponent(artId)}/exists`
    );
    return Boolean(data);
  },

  async count(artId) {
    const { data } = await api.get(
      `/api/likes/art/${encodeURIComponent(artId)}/count`
    );
    return Number(data || 0);
  },
};
