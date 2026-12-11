const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

/**
 * Converts a storage key returned by the API into the URL served by ArtShip.
 * External URLs and already-resolved storage paths are preserved.
 */
export function getStorageImageUrl(value) {
  if (!value) return '';
  if (/^(https?:|data:|blob:)/i.test(value)) return value;

  const path = value.startsWith('/api/storage/images/')
    ? value
    : `/api/storage/images/${encodeURIComponent(value)}`;

  return `${API_BASE_URL}${path}`;
}
