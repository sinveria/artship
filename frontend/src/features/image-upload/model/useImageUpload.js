import { useState } from 'react';
import { uploadImage as uploadImageRequest } from '../api/uploadImage';

export function useImageUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  async function upload(file) {
    setIsUploading(true);
    setError('');

    try {
      return await uploadImageRequest(file);
    } catch (uploadError) {
      setError(uploadError.message || 'Не удалось загрузить изображение.');
      throw uploadError;
    } finally {
      setIsUploading(false);
    }
  }

  return { upload, isUploading, error, clearError: () => setError('') };
}
