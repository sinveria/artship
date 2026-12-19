import { api } from '../../../shared/api/client';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';

function unwrapPage(data) {
  return Array.isArray(data) ? data : (data?.content || []);
}

function normalizeTag(tag) {
  if (typeof tag === 'string') return tag;
  return tag?.name || tag?.tagName || '';
}

export function normalizeArt(dto) {
  if (!dto) return null;

  const author = dto.author || {};
  const imageKey = dto.image || dto.imageUrl || '';
  const tags = Array.isArray(dto.tags)
    ? dto.tags.map(normalizeTag).filter(Boolean)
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
    const { data } = await api.get(
      `/api/art-tags/art/${encodeURIComponent(art.id)}/tags`
    );

    const tags = Array.isArray(data)
      ? data.map(normalizeTag).filter(Boolean)
      : [];

    return { ...art, tags };
  } catch {
    return art;
  }
}

async function attachTagsToList(arts) {
  return Promise.all(arts.map(attachTags));
}

async function syncArtTags(artId, tags = []) {
  const tagNames = [
    ...new Set(
      tags
        .map((tag) => String(tag).trim().replace(/^#/, ''))
        .filter(Boolean)
    ),
  ].slice(0, 10);

  // Удаляем старые связи. Для нового арта список будет пустым,
  // поэтому запрос безопасен и позволяет использовать один механизм
  // как при создании, так и при последующей синхронизации.
  await api.delete(
    `/api/art-tags/art/${encodeURIComponent(artId)}/tags`
  );

  if (tagNames.length > 0) {
    await api.post(
      `/api/art-tags/art/${encodeURIComponent(artId)}/tags/batch`,
      { tagNames }
    );
  }

  return tagNames;
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message
    || error?.response?.data?.error
    || error?.message
    || fallback;
}

export const artApi = {

  async searchByTitle(query, { page = 0, size = 40 } = {}) {
    const normalized = String(query || '').trim();
    if (!normalized) return [];
    const { data } = await api.get('/api/arts/search', {
      params: { title: normalized, page, size },
    });
    return attachTagsToList(unwrapPage(data).map(normalizeArt).filter(Boolean));
  },

  async searchByTagName(tagName, { page = 0, size = 40 } = {}) {
    const normalized = String(tagName || '').trim().replace(/^#/, '');
    if (!normalized) return [];
    const { data } = await api.get(`/api/arts/tag/name/${encodeURIComponent(normalized)}`, {
      params: { page, size },
    });
    return attachTagsToList(unwrapPage(data).map(normalizeArt).filter(Boolean));
  },

  async getAll({ page = 0, size = 20 } = {}) {
    const { data } = await api.get('/api/arts', {
      params: { page, size },
    });

    return attachTagsToList(
      unwrapPage(data).map(normalizeArt).filter(Boolean)
    );
  },

  async getByAuthor(authorId, { page = 0, size = 100 } = {}) {
    if (!authorId) return [];

    const { data } = await api.get(
      `/api/arts/author/${encodeURIComponent(authorId)}`,
      { params: { page, size } }
    );

    return attachTagsToList(
      unwrapPage(data).map(normalizeArt).filter(Boolean)
    );
  },

  // The backend maintains a private collection named 'Понравившиеся' in sync with likes.
  async getLikedByUser(userId, { page = 0, size = 100 } = {}) {
    if (!userId) return [];

    const { data: collectionsData } = await api.get(
      `/api/collections/user/${encodeURIComponent(userId)}`,
      { params: { page: 0, size: 100 } }
    );

    const likedCollection = unwrapPage(collectionsData)
      .find((collection) => collection?.title === 'Понравившиеся');

    if (!likedCollection?.id) return [];

    const { data: artsData } = await api.get(
      `/api/collection-arts/collection/${encodeURIComponent(likedCollection.id)}/arts`,
      { params: { page, size } }
    );

    return attachTagsToList(
      unwrapPage(artsData).map(normalizeArt).filter(Boolean)
    );
  },

  async getById(id) {
    try {
      const { data } = await api.get(
        `/api/arts/${encodeURIComponent(id)}`
      );

      return attachTags(normalizeArt(data));
    } catch (error) {
      if (error?.response?.status === 404) return null;

      const requestError = new Error(
        getErrorMessage(error, 'Не удалось загрузить публикацию.')
      );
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

      const createdArt = normalizeArt(data);

      // Теги сохраняются отдельным запросом после создания арта,
      // поскольку ID арта появляется только после POST /api/arts.
      if (createdArt?.id) {
        const savedTags = await syncArtTags(
          createdArt.id,
          payload.tags || []
        );

        return {
          ...createdArt,
          tags: savedTags,
        };
      }

      return createdArt;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, 'Не удалось создать публикацию.')
      );
    }
  },

  async update(id, changes) {
    try {
      const body = {};

      if (changes.title !== undefined) body.title = changes.title;
      if (changes.description !== undefined) body.description = changes.description;
      if (changes.imageKey !== undefined) body.image = changes.imageKey;
      if (changes.isPublic !== undefined) body.isPublicFlag = changes.isPublic;

      const { data } = await api.put(
        `/api/arts/${encodeURIComponent(id)}`,
        body
      );

      const updatedArt = normalizeArt(data);

      if (changes.tags !== undefined) {
        const savedTags = await syncArtTags(id, changes.tags);
        return { ...updatedArt, tags: savedTags };
      }

      return attachTags(updatedArt);
    } catch (error) {
      throw new Error(
        getErrorMessage(error, 'Не удалось обновить публикацию.')
      );
    }
  },

  async remove(id) {
    try {
      await api.delete(`/api/arts/${encodeURIComponent(id)}`);
      return { id, removed: true };
    } catch (error) {
      throw new Error(
        getErrorMessage(error, 'Не удалось удалить публикацию.')
      );
    }
  },
};