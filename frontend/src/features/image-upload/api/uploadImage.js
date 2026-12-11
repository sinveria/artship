import { api } from '../../../shared/api/client';

export async function uploadImage(file) {
  if (!(file instanceof File)) {
    throw new Error('Выберите изображение для загрузки.');
  }

  const body = new FormData();
  body.append('file', file);

  try {
    // Do not set Content-Type manually: the browser adds the multipart boundary.
    const { data } = await api.post('/api/storage/images', body);

    if (!data?.key) {
      throw new Error('Сервер не вернул ключ загруженного изображения.');
    }

    return data;
  } catch (error) {
    const message = error?.response?.data?.message
      || error?.response?.data?.error
      || error?.message
      || 'Не удалось загрузить изображение.';
    throw new Error(message);
  }
}
