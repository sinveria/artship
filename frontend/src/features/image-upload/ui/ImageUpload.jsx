import { useEffect, useState } from 'react';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';
import styles from './ImageUpload.module.css';

const DEFAULT_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

export function ImageUpload({
  value = '',
  file = null,
  onChange,
  label = 'Изображение',
  description = 'JPG, PNG или WebP · до 10 МБ',
  accept = DEFAULT_ACCEPT,
  maxSize = 10 * 1024 * 1024,
  className = '',
  disabled = false,
}) {
  const [filePreview, setFilePreview] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!file) {
      setFilePreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(file);
    setFilePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [file]);

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (!selectedFile) return;

    setValidationError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedFile.type)) {
      setValidationError('Поддерживаются только JPG, PNG и WebP.');
      return;
    }
    if (selectedFile.size > maxSize) {
      setValidationError('Размер файла не должен превышать 10 МБ.');
      return;
    }

    onChange?.(selectedFile);
  }

  const imageSrc = filePreview || getStorageImageUrl(value);

  return (
    <div className={`${styles.root} ${className}`}>
      {imageSrc ? (
        <img className={styles.preview} src={imageSrc} alt="Предпросмотр изображения" />
      ) : (
        <div className={styles.placeholder} aria-hidden="true">＋</div>
      )}

      <div className={styles.content}>
        <strong>{label}</strong>
        <span>{file ? 'Новое изображение выбрано — загрузим при сохранении профиля.' : description}</span>
        <label className={`${styles.choose} ${disabled ? styles.disabled : ''}`}>
          Выбрать файл
          <input
            type="file"
            accept={accept}
            onChange={handleFileChange}
            disabled={disabled}
          />
        </label>
        {(value || file) && (
          <button type="button" className={styles.remove} onClick={() => {
            setValidationError('');
            onChange?.(null);
          }}>
            Удалить изображение
          </button>
        )}
        {validationError && <span className={styles.error} role="alert">{validationError}</span>}
      </div>
    </div>
  );
}
