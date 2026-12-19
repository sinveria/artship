import { api } from '../../../shared/api/client';

function unwrapPage(data) {
  return {
    items: Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [],
    total: Number(data?.totalElements ?? data?.length ?? 0),
    page: Number(data?.number ?? 0),
    totalPages: Number(data?.totalPages ?? 1),
  };
}

export const followApi = {
  async follow(userId) {
    const { data } = await api.post(`/api/follow/${userId}`);
    return data;
  },
  async unfollow(userId) {
    const { data } = await api.delete(`/api/follow/${userId}`);
    return data;
  },
  async isFollowing(userId) {
    const { data } = await api.get(`/api/follow/check/${userId}`);
    return Boolean(data?.isFollowing);
  },
  async getCounts(userId) {
    const { data } = await api.get(`/api/follow/count/${userId}`);
    return { followers: Number(data?.followers || 0), following: Number(data?.following || 0) };
  },
  async getFollowers(userId, { page = 0, size = 20, username = '' } = {}) {
    const { data } = await api.get(`/api/follow/followers/${userId}/search`, { params: { page, size, ...(username ? { username } : {}) } });
    return unwrapPage(data);
  },
  async getFollowing(userId, { page = 0, size = 20, username = '' } = {}) {
    const { data } = await api.get(`/api/follow/following/${userId}/search`, { params: { page, size, ...(username ? { username } : {}) } });
    return unwrapPage(data);
  },
};
