import { mockProfiles } from '../../../shared/mocks/mockProfiles';

const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getProfileByUsername(username) {
  await wait();
  const normalized = decodeURIComponent(username || '').replace(/^@/, '').toLowerCase();
  return mockProfiles.find((profile) => profile.username.toLowerCase() === normalized) || null;
}
