import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  login as loginRequest,
  logout as logoutRequest,
  refreshSession,
  register as registerRequest,
  updateUserProfile,
  deleteAccount as deleteAccountRequest,
} from '../api/AuthApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    refreshSession()
      .then((result) => {
        if (active && result?.user) setUser(result.user);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const signIn = useCallback(async (credentials) => {
    const result = await loginRequest(credentials);
    setUser(result.user);
    return result;
  }, []);

  const signUp = useCallback((payload) => registerRequest(payload), []);

  const updateProfile = useCallback(async (profileData) => {
    if (!user?.id) throw new Error('Сначала войдите в аккаунт.');
    const updatedUser = await updateUserProfile(profileData);
    setUser(updatedUser);
    return updatedUser;
  }, [user]);

  const deleteAccount = useCallback(async () => {
    await deleteAccountRequest();
    setUser(null);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    signIn,
    signUp,
    signOut,
    updateProfile,
    deleteAccount,
  }), [user, isLoading, signIn, signUp, signOut, updateProfile, deleteAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return context;
}
