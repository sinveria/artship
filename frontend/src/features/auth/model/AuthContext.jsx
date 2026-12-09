import { createContext, useContext, useMemo, useState } from 'react';
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  updateUserProfile,
} from '../api/AuthApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUser());

  async function signIn(credentials) {
    const result = await loginRequest(credentials);
    setUser(result.user);
    return result;
  }

  async function signUp(payload) {
    return registerRequest(payload);
  }

  async function updateProfile(profileData) {
    if (!user?.id) throw new Error('Сначала войдите в аккаунт.');
    const updatedUser = await updateUserProfile(user.id, profileData);
    setUser(updatedUser);
    return updatedUser;
  }

  async function signOut() {
    await logoutRequest();
    setUser(null);
  }

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    signIn,
    signUp,
    signOut,
    updateProfile,
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return context;
}
