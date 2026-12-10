import { mockArts } from '../../../shared/mocks/mockArts';

// Единая точка работы с публикациями. Сейчас используется localStorage mock-адаптер;
// при готовности backend достаточно заменить реализацию методов, не меняя страницы.
const STORAGE_KEY = 'artship_mock_arts_v1';

function readStoredArts() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(value)) return [];
    return value.map((art) => {
      const normalized = { ...art };
      delete normalized.category;
      return normalized;
    });
  } catch {
    return [];
  }
}

function writeStoredArts(arts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arts));
  } catch {
    throw new Error('Не удалось сохранить публикацию. Возможно, хранилище браузера заполнено. Попробуй выбрать изображение меньшего размера.');
  }
}

export const artApi = {
  async getAll() {
    return readStoredArts();
  },
  async getByAuthor(username) {
    return readStoredArts().filter((art) => art.author === username);
  },
  async getById(id) {
    const storedArt = readStoredArts().find((art) => String(art.id) === String(id));
    if (storedArt) return storedArt;
    return mockArts.find((art) => String(art.id) === String(id)) || null;
  },
  async create(payload) {
    const arts = readStoredArts();
    const publication = { ...payload };
    delete publication.category;
    const created = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...publication,
      createdAt: new Date().toISOString(),
      likes: 0,
      source: 'local',
    };
    writeStoredArts([created, ...arts]);
    return created;
  },
  async update(id, changes) {
    const arts = readStoredArts();
    const index = arts.findIndex((art) => String(art.id) === String(id));
    if (index === -1) {
      throw new Error('Не удалось найти публикацию для редактирования.');
    }

    const updated = { ...arts[index], ...changes, id: arts[index].id, source: 'local' };
    delete updated.category;
    arts[index] = updated;
    writeStoredArts(arts);
    return updated;
  },
  async remove(id) {
    const arts = readStoredArts();
    const nextArts = arts.filter((art) => String(art.id) !== String(id));
    if (nextArts.length === arts.length) {
      throw new Error('Не удалось найти публикацию для удаления.');
    }

    writeStoredArts(nextArts);
    return { id, removed: true };
  },
};
