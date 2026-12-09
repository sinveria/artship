// Единая точка работы с публикациями. Сейчас используется localStorage mock-адаптер;
// при готовности backend достаточно заменить реализацию методов, не меняя страницы.
const STORAGE_KEY = 'artship_mock_arts_v1';

function readStoredArts() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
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
  async create(payload) {
    const arts = readStoredArts();
    const created = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...payload,
      createdAt: new Date().toISOString(),
      likes: 0,
      source: 'local',
    };
    writeStoredArts([created, ...arts]);
    return created;
  },
};
