import { api } from '../../../shared/api/client';

export const tagApi = {
  async search(query) {
    const name = String(query || '').trim().replace(/^#/, '');
    if (!name) return [];
    const { data } = await api.get('/api/tags/search', { params: { name } });
    return Array.isArray(data) ? data : [];
  },
};
