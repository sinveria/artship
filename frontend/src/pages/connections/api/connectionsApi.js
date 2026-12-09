import { mockProfiles } from '../../../shared/mocks/mockProfiles';
const KEY = 'artship_mock_relationships_v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (value) => localStorage.setItem(KEY, JSON.stringify(value));
export function getConnections(username, currentUser) {
  const state = read();
  const own = currentUser?.username?.toLowerCase() === username.toLowerCase();
  const profile = own ? { id: currentUser.id || 'current-user', username: currentUser.username, displayName: currentUser.displayName || currentUser.username, avatar: currentUser.avatar || '', bio: currentUser.bio || '' } : mockProfiles.find((p) => p.username.toLowerCase() === username.toLowerCase());
  if (!profile) return null;
  const others = mockProfiles.filter((p) => p.username !== profile.username);
  const saved = state[profile.username] || {};
  const followers = (saved.followers || others.slice(1,3).map(p=>p.username)).map(n=>mockProfiles.find(p=>p.username===n)).filter(Boolean);
  const following = (saved.following || others.slice(0,2).map(p=>p.username)).map(n=>mockProfiles.find(p=>p.username===n)).filter(Boolean);
  return { profile, followers, following };
}
export function isFollowing(owner, target) { return Boolean(read()[owner]?.following?.includes(target)); }
export function toggleFollow(owner, target) {
  const state = read(); const entry = state[owner] || { following: [] }; const set = new Set(entry.following || []);
  if (set.has(target)) set.delete(target); else set.add(target);
  state[owner] = { ...entry, following: [...set] }; write(state); return set.has(target);
}
