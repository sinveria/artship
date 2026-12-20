import { api } from '../../../shared/api/client';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';
import { normalizeArt } from '../../art';

function unwrapPage(data) {
  return Array.isArray(data) ? data : (data?.content || []);
}

function normalizeCollection(dto) {
  if (!dto) return null;
  return {
    ...dto,
    id: dto.id,
    title: dto.title || '',
    description: dto.description || '',
    isPublic: dto.isPublic !== false,
    coverImageKey: dto.coverImageUrl || '',
    coverImage: getStorageImageUrl(dto.coverImageUrl || ''),
    userId: dto.userId,
    username: dto.username || '',
    artCount: Number(dto.artCount ?? dto.artsCount ?? dto.worksCount ?? dto.arts?.length) || 0,
    arts: Array.isArray(dto.arts) ? dto.arts.map(normalizeArt).filter(Boolean) : [],
  };
}

function paramsFromPayload(payload) {
  const params = {};
  ['title', 'description', 'isPublic', 'coverImageUrl'].forEach((key) => {
    if (payload[key] !== undefined && payload[key] !== null) params[key] = payload[key];
  });
  return params;
}

export const collectionApi = {
  async getByUser(userId, { page = 0, size = 100 } = {}) {
    const { data } = await api.get(`/api/collections/user/${encodeURIComponent(userId)}`, {
      params: { page, size },
    });
    return unwrapPage(data).map(normalizeCollection).filter(Boolean);
  },

  async getById(collectionId) {
    const { data } = await api.get(`/api/collections/${encodeURIComponent(collectionId)}`);
    return normalizeCollection(data);
  },

  async getArts(collectionId, { page = 0, size = 100 } = {}) {
    const { data } = await api.get(
      `/api/collection-arts/collection/${encodeURIComponent(collectionId)}/arts`,
      { params: { page, size } },
    );
    return unwrapPage(data).map(normalizeArt).filter(Boolean);
  },

  async create(payload) {
    const { data } = await api.post('/api/collections', null, {
      params: paramsFromPayload(payload),
    });
    return normalizeCollection(data);
  },

  async update(collectionId, payload) {
    const { data } = await api.put(
      `/api/collections/${encodeURIComponent(collectionId)}`,
      null,
      { params: paramsFromPayload(payload) },
    );
    return normalizeCollection(data);
  },

  async remove(collectionId) {
    await api.delete(`/api/collections/${encodeURIComponent(collectionId)}`);
  },

  async addArt(collectionId, artId) {
    const { data } = await api.post(
      `/api/collection-arts/collection/${encodeURIComponent(collectionId)}/art/${encodeURIComponent(artId)}`,
    );
    return data;
  },

  async removeArt(collectionId, artId) {
    await api.delete(
      `/api/collection-arts/collection/${encodeURIComponent(collectionId)}/art/${encodeURIComponent(artId)}`,
    );
  },
};
