import { api } from '../../../shared/api/client';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';

function unwrapPage(data) {
  return Array.isArray(data) ? data : (data?.content || []);
}

export function normalizeArt(dto) {
  if (!dto) return null;
  const author = dto.author || {};
  const imageKey = dto.image || dto.imageUrl || '';
  const tags = Array.isArray(dto.tags)
    ? dto.tags.map((tag) => typeof tag === 'string' ? tag : tag?.name).filter(Boolean)
    : [];

  return {
    ...dto,
    id: dto.id,
    title: dto.title || '',
    description: dto.description || '',
    imageKey,
    image: getStorageImageUrl(imageKey),
    authorId: author.id ?? dto.authorId ?? null,
    author: author.username || dto.authorUsername || '',
    authorName: author.displayName || author.username || dto.authorName || '',
    authorAvatar: getStorageImageUrl(author.avatarUrl || author.avatar || ''),
    isPublic: dto.isPublicFlag ?? dto.publicFlag ?? true,
    visibility: (dto.isPublicFlag ?? dto.publicFlag ?? true) ? 'public' : 'private',
    likes: Number(dto.likes ?? dto.likeCount ?? 0),
    tags,
    createdAt: dto.createdAt,
    source: 'backend',
  };
}


async function attachTags(art) {
  if (!art?.id) return art;
  try {
    const { data } = await api.get(`/api/tags/art/${encodeURIComponent(art.id)}`);
    return { ...art, tags: Array.isArray(data) ? data.map((tag) => tag?.name).filter(Boolean) : [] };
  } catch {
    return art;
  }
}

async function attachTagsToList(arts) {
  return Promise.all(arts.map(attachTags));
}

async function syncArtTags(artId, tags = []) {
  await api.delete(`/api/art-tags/art/${encodeURIComponent(artId)}/tags`);
  const tagNames = [...new Set(tags.map((tag) => String(tag).trim().replace(/^#/, '')).filter(Boolean))].slice(0, 10);
  if (tagNames.length) {
    await api.post(`/api/art-tags/art/${encodeURIComponent(artId)}/tags/batch`, { tagNames });
  }
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message
    || error?.response?.data?.error
    || error?.message
    || fallback;
}

export const artApi = {
  async getAll({ page = 0, size = 20 } = {}) {
    const { data } = await api.get('/api/arts', { params: { page, size } });
    return unwrapPage(data).map(normalizeArt);
  },

  async getByAuthor(authorId, { page = 0, size = 100 } = {}) {
    if (!authorId) return [];
    const { data } = await api.get(`/api/arts/author/${encodeURIComponent(authorId)}`, {
      params: { page, size },
    });
    return unwrapPage(data).map(normalizeArt);
  },

  // The backend maintains a private collection named 'Понравившиеся' in sync with likes.
  async getLikedByUser(userId, { page = 0, size = 100 } = {}) {
    if (!userId) return [];

    const { data: collectionsData } = await api.get(
      `/api/collections/user/${encodeURIComponent(userId)}`,
      { params: { page: 0, size: 100 } },
    );
    const likedCollection = unwrapPage(collectionsData)
      .find((collection) => collection?.title === 'Понравившиеся');

    if (!likedCollection?.id) return [];

    const { data: artsData } = await api.get(
      `/api/collection-arts/collection/${encodeURIComponent(likedCollection.id)}/arts`,
      { params: { page, size } },
    );
    return unwrapPage(artsData).map(normalizeArt).filter(Boolean);
  },

  async getById(id) {
    try {
      const { data } = await api.get(`/api/arts/${encodeURIComponent(id)}`);
      return normalizeArt(data);
    } catch (error) {
      if (error?.response?.status === 404) return null;
      const requestError = new Error(getErrorMessage(error, 'Не удалось загрузить публикацию.'));
      requestError.status = error?.response?.status;
      requestError.response = error?.response;
      throw requestError;
    }
  },

  async create(payload) {
    try {
      const { data } = await api.post('/api/arts', {
        title: payload.title,
        description: payload.description || '',
        image: payload.imageKey || payload.image,
        isPublicFlag: payload.isPublic !== false,
      });
      return normalizeArt(data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Не удалось создать публикацию.'));
    }
  },

  async update(id, changes) {
    try {
      const body = {};
      if (changes.title !== undefined) body.title = changes.title;
      if (changes.description !== undefined) body.description = changes.description;
      if (changes.imageKey !== undefined) body.image = changes.imageKey;
      if (changes.isPublic !== undefined) body.isPublicFlag = changes.isPublic;
      const { data } = await api.put(`/api/arts/${encodeURIComponent(id)}`, body);
      return normalizeArt(data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Не удалось обновить публикацию.'));
    }
  },

  async remove(id) {
    try {
      await api.delete(`/api/arts/${encodeURIComponent(id)}`);
      return { id, removed: true };
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Не удалось удалить публикацию.'));
    }
  },
};
