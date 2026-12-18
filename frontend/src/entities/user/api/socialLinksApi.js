import { api } from '../../../shared/api/client';

export async function getSocialLinks(userId, { onlyVisible = true } = {}) {
  const { data } = await api.get(`/api/social-links/user/${encodeURIComponent(userId)}`, {
    params: { onlyVisible },
  });
  return Array.isArray(data?.socialLinks) ? data.socialLinks : [];
}

export async function getSocialPlatforms() {
  const { data } = await api.get('/api/social-links/platforms');
  return data?.platforms || [];
}

export async function replaceSocialLinks(userId, links) {
  const { data } = await api.put('/api/social-links/batch', links, {
    params: { userId },
  });
  return data?.socialLinks || [];
}

export async function requestPasswordReset(email) {
  const { data } = await api.post('/api/auth/forgot-password', null, {
    params: { email },
  });
  return data;
}

export async function resetPassword(token, newPassword) {
  const { data } = await api.post('/api/auth/reset-password', null, {
    params: { token, newPassword },
  });
  return data;
}
