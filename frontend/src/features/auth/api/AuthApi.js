import { api } from '../../../shared/api/client';
import { getStorageImageUrl } from '../../../shared/lib/image/getStorageImageUrl';

const ACCESS_TOKEN_KEY = 'accessToken';

export function normalizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email || '',
    displayName: user.displayName || user.username,
    avatarKey: user.avatarUrl || user.avatarKey || '',
    avatar: getStorageImageUrl(user.avatarUrl || user.avatar || ''),
    bio: user.bio || '',
    isPublic: user.isPublic ?? true,
    createdAt: user.createdAt || null,
    profileCompleted: Boolean(user.displayName || user.avatarUrl || user.bio),
    userRole: user.userRole,
  };
}

function saveSession(result) {
  if (result?.accessToken) {
    localStorage.setItem(ACCESS_TOKEN_KEY, result.accessToken);
  }
  return { ...result, user: normalizeUser(result?.user) };
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.error
    || error?.response?.data?.message
    || error?.message
    || fallback;
}

export async function register({ username, email, password }) {
  try {
    const { data } = await api.post('/api/auth/register', {
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
    return { ...data, user: normalizeUser(data.user) };
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Не удалось создать аккаунт.'));
  }
}

export async function login({ identifier, email, password }) {
  const loginIdentifier = (identifier || email || '').trim();
  const loginEmail = loginIdentifier.includes('@')
    ? loginIdentifier.toLowerCase()
    : `${loginIdentifier}@login.invalid`;
  try {
    const { data } = await api.post('/api/auth/login', {
      // The backend's shared AuthRequest requires email even though login
      // authenticates by username OR email and never uses this field.
      username: loginIdentifier,
      email: loginEmail,
      password,
    });
    return saveSession(data);
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Не удалось войти. Проверьте данные.'));
  }
}

export async function refreshSession() {
  try {
    const { data } = await api.post('/api/auth/refresh');
    return saveSession(data);
  } catch (error) {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    return null;
  }
}

export async function updateUserProfile(profileData) {
  try {
    const payload = {
      displayName: profileData.displayName,
      avatarUrl: profileData.avatarKey ?? profileData.avatar,
      bio: profileData.bio,
      isPublic: profileData.isPublic,
    };
    const { data } = await api.put('/api/users/me', payload);
    return normalizeUser(data);
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Не удалось сохранить профиль.'));
  }
}

export async function logout() {
  try {
    await api.post('/api/auth/logout');
  } finally {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
}

export async function verifyEmail(token) {
  try {
    const { data } = await api.post('/api/auth/verify-email', null, {
      params: { token },
    });
    return data;
  } catch (error) {
    throw new Error(
      getErrorMessage(error, 'Не удалось подтвердить почту.')
    );
  }
}

export async function resendVerificationEmail(email) {
  try {
    const { data } = await api.post('/api/auth/resend-verification', null, {
      params: { email: email.trim().toLowerCase() },
    });
    return data;
  } catch (error) {
    throw new Error(
      getErrorMessage(error, 'Не удалось повторно отправить письмо.')
    );
  }
}