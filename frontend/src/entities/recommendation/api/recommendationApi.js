import { api } from '../../../shared/api/client';
import { normalizeArt } from '../../art/api/artApi';

function unwrapPage(data) {
  return Array.isArray(data) ? data : (data?.content || []);
}

export const recommendationApi = {
  async getRecommendations({ page = 0, size = 40 } = {}) {
    const { data } = await api.get('/api/recommendations', {
      params: { page, size },
    });

    return unwrapPage(data)
      .map(normalizeArt)
      .filter(Boolean);
  },

  async getInterests() {
    const { data } = await api.get('/api/recommendations/interests');
    return Array.isArray(data) ? data : [];
  },

  async recordView(artId) {
    if (artId == null) return;
    await api.post(`/api/recommendations/view/${encodeURIComponent(artId)}`);
  },
};
