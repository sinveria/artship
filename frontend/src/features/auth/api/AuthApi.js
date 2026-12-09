import { MOCK_MODE } from '../../../shared/config/mockMode';

const USERS_KEY = 'artship_mock_users';
const SESSION_KEY = 'artship_mock_session';
const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

function readUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function toPublicUser(user) {
  if (!user) return null;
  const { password, ...publicUser } = user;
  return publicUser;
}

export async function register(payload) {
  if (!MOCK_MODE) throw new Error('Реальный API авторизации пока не подключён.');
  await wait();
  const users = readUsers();
  const email = payload.email.trim().toLowerCase();
  const username = payload.username.trim();

  if (users.some((user) => user.email.toLowerCase() === email)) {
    throw new Error('Пользователь с такой почтой уже зарегистрирован.');
  }
  if (users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('Это имя пользователя уже занято.');
  }

  const user = {
    id: `mock-${Date.now()}`,
    username,
    email,
    displayName: username,
    avatar: '',
    cover: '',
    bio: '',
    location: '',
    website: '',
    socialLinks: {},
    profileCompleted: false,
    followers: 0,
    following: 0,
    createdAt: new Date().toISOString(),
    password: payload.password,
  };

  saveUsers([...users, user]);
  return { user: toPublicUser(user), message: 'Аккаунт создан.' };
}

export async function login({ identifier, username, email, password }) {
  if (!MOCK_MODE) throw new Error('Реальный API авторизации пока не подключён.');
  await wait();
  const value = (identifier || email || username || '').trim().toLowerCase();
  const user = readUsers().find((item) =>
    (item.email.toLowerCase() === value || item.username.toLowerCase() === value)
      && item.password === password
  );
  if (!user) throw new Error('Неверный email, имя пользователя или пароль.');

  const publicUser = toPublicUser(user);
  localStorage.setItem(SESSION_KEY, JSON.stringify(publicUser));
  return { user: publicUser, accessToken: 'mock-access-token' };
}

export async function updateUserProfile(userId, profileData) {
  if (!MOCK_MODE) throw new Error('Реальный API профиля пока не подключён.');
  await wait(200);
  const users = readUsers();
  const index = users.findIndex((item) => item.id === userId);
  if (index < 0) throw new Error('Пользователь не найден. Попробуйте войти снова.');

  const updated = { ...users[index], ...profileData, profileCompleted: true };
  users[index] = updated;
  saveUsers(users);
  const publicUser = toPublicUser(updated);
  localStorage.setItem(SESSION_KEY, JSON.stringify(publicUser));
  return publicUser;
}

export async function logout() {
  await wait(80);
  localStorage.removeItem(SESSION_KEY);
  return { success: true };
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}
