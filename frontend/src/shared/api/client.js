import axios from 'axios';

export const api = axios.create({
  // Vite proxies /api to the backend container during development.
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  // Let Axios/browser select the Content-Type for each request body.
  // FormData requires a browser-generated multipart boundary.
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
