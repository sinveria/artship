import { api } from '../../../shared/api/client';

export const likeApi = {
  async add(userId, artId) {
    const { data } = await api.post(`/api/likes/user/${userId}/art/${artId}`);
    return data;
  },
  async remove(userId, artId) {
    await api.delete(`/api/likes/user/${userId}/art/${artId}`);
  },
  async exists(userId, artId) {
    const { data } = await api.get(`/api/likes/user/${userId}/art/${artId}/exists`);
    return Boolean(data);
  },
  async count(artId) {
    const { data } = await api.get(`/api/likes/art/${artId}/count`);
    return Number(data || 0);
  },
};
