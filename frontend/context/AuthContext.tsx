'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiAuthError, getStoredToken, getStoredUser, setStoredToken, setStoredUser } from '../services/api';
import { UserProfile } from '../store/useChatStore';

type AuthContextValue = {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isVerified: boolean;
  pendingEmail: string | null;
  setPendingEmail: (email: string | null) => void;
  loginWithGoogle: () => void;
  register: (name: string, email: string, password: string) => Promise<{ devCode?: string }>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendVerificationCode: (email: string) => Promise<{ devCode?: string }>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setSession: (token: string, user: UserProfile) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Decode JWT locally to check expiry without network call
const decodeJwt = (token: string): { exp?: number } | null => {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]));
    return payload;
  } catch {
    return null;
  }
};

// Check if JWT token is still valid
const isTokenValid = (token: string | null): boolean => {
  if (!token) return false;
  const payload = decodeJwt(token);
  if (!payload?.exp) return false;
  // exp is in seconds, Date.now() is in milliseconds
  return payload.exp * 1000 > Date.now();
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const setSession = useCallback((nextToken: string, nextUser: UserProfile) => {
    setStoredToken(nextToken);
    setStoredUser(nextUser);
    setToken(nextToken);
    setUser(nextUser);
    setPendingEmail(null);
  }, []);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setStoredUser(null);
    setToken(null);
    setUser(null);
    setPendingEmail(null);
    // Also clear auth cookie
    document.cookie = 'token=; path=/; max-age=0; SameSite=Lax';
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = getStoredToken();
    const storedUser = getStoredUser();

    if (storedToken && isTokenValid(storedToken)) {
      setToken(storedToken);
      if (storedUser) {
        setUser(storedUser);
        return;
      }

      try {
        const { user: authUser } = await api.getAuthUser();
        if (authUser) {
          setSession(storedToken, authUser);
          return;
        }
      } catch {
        // Backend unavailable or auth failed — clear session
      }
    }

    clearSession();
  }, [clearSession, setSession]);

  useEffect(() => {
    // ⚡ Initialize auth instantly from localStorage
    const initAuth = () => {
      const storedToken = getStoredToken();
      const storedUser = getStoredUser();

      if (storedToken && isTokenValid(storedToken)) {
        setToken(storedToken);
        if (storedUser) {
          setUser(storedUser);
          setLoading(false);
          return;
        }

        api.getAuthUser()
          .then(({ user: authUser }) => {
            if (authUser) {
              setSession(storedToken, authUser);
            }
          })
          .catch(() => {
            clearSession();
          })
          .finally(() => {
            setLoading(false);
          });

        return;
      }

      clearSession();
      setLoading(false);
    };

    // Initialize synchronously — no network, no wait
    initAuth();

    // Safety net: if loading takes more than 3 seconds, force redirect
    const safetyTimeout = setTimeout(() => {
      if (loading) {
        console.warn('Auth initialization taking too long — forcing load complete');
        setLoading(false);
      }
    }, 3000);

    return () => clearTimeout(safetyTimeout);
  }, [clearSession, setSession]);

  const loginWithGoogle = useCallback(() => {
    window.location.href = api.loginUrl;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await api.register(name, email, password);
    if (result.user) setUser(result.user);
    setPendingEmail(email.trim().toLowerCase());
    return { devCode: result.devCode };
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const result = await api.login(email, password);
        if (result.token && result.user) {
          setSession(result.token, result.user);
          // Also set auth cookie
          document.cookie = `token=${result.token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
          setPendingEmail(null);
          return;
        }
      } catch (error) {
        const err = error as Error & { code?: string };
        if (err.code === 'EMAIL_NOT_VERIFIED' || err.message?.toLowerCase().includes('verify')) {
          setPendingEmail(email.trim().toLowerCase());
        }
        throw error;
      }
    },
    [setSession]
  );

  const sendVerificationCode = useCallback(async (email: string) => {
    const result = await api.sendVerificationCode(email);
    setPendingEmail(email.trim().toLowerCase());
    return { devCode: result.devCode };
  }, []);

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const result = await api.verifyEmail(email, code);
      if (!result.token || !result.user) {
        throw new Error('Verification succeeded but no session was returned.');
      }
      setSession(result.token, result.user);
      // Also set auth cookie
      document.cookie = `token=${result.token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
      setPendingEmail(null);
    },
    [setSession]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // clear local session even if network fails
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(token && user),
      isVerified: Boolean(user?.isVerified),
      pendingEmail,
      setPendingEmail,
      loginWithGoogle,
      register,
      loginWithEmail,
      sendVerificationCode,
      verifyEmail,
      logout,
      refreshUser,
      setSession
    }),
    [
      user,
      token,
      loading,
      pendingEmail,
      loginWithGoogle,
      register,
      loginWithEmail,
      sendVerificationCode,
      verifyEmail,
      logout,
      refreshUser,
      setSession
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export { ApiAuthError };
