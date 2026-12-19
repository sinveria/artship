// Единый контракт репозитория публикаций. Сейчас источник — mock/localStorage.
// При подключении backend заменяем реализацию функций, не меняя страницы и виджеты.
import { mockArts } from '../../../shared/mocks/mockArts';

const STORAGE_KEY = 'artship_mock_created_arts';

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
    throw new Error('Не удалось сохранить публикацию. Возможно, хранилище браузера заполнено. Попробуй изображение меньшего размера.');
  }
}

export function getArts() {
  return [...readStoredArts(), ...mockArts];
}

export function getArtsByAuthor(username) {
  const normalized = String(username || '').toLowerCase();
  return getArts().filter((art) => art.author?.toLowerCase() === normalized);
}

export async function createArt(payload) {
  const art = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: payload.title.trim(),
    description: payload.description.trim(),
    author: payload.author,
    authorId: payload.authorId,
    image: payload.image,
    tags: payload.tags || [],
    visibility: payload.visibility || 'public',
    status: 'published',
    height: 'medium',
    likes: 0,
    createdAt: new Date().toISOString(),
    source: 'local',
  };
  writeStoredArts([art, ...readStoredArts()]);
  return art;
}

export function getCreatedArts() {
  return readStoredArts();
}
