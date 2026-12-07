import { api } from '../../../shared/api/client';

// Backend endpoint: POST /api/auth/login
export const login = async (credentials) => {
  const { data } = await api.post('/api/auth/login', credentials);
  return data;
};

// Backend endpoint: POST /api/auth/register
export const register = async (payload) => {
  const { data } = await api.post('/api/auth/register', payload);
  return data;
};
