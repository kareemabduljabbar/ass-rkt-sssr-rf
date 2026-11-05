import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as api from '@/api/endpoints';
import { isAbortError } from '@/api/http';
import type { User } from '@/api/types';

interface AuthContextValue {
  user: User | null;

  loading: boolean;
  login: (input: api.LoginInput) => Promise<User>;
  register: (input: api.RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  changePassword: (input: api.ChangePasswordInput) => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await api.getMe();
      setUser(response.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api
      .getMe(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setUser(response.user);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted || isAbortError(reason)) return;
        setUser(null);
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const login = useCallback(async (input: api.LoginInput) => {
    const response = await api.login(input);
    setUser(response.user);
    return response.user;
  }, []);

  const register = useCallback(async (input: api.RegisterInput) => {
    const response = await api.register(input);
    setUser(response.user);
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const changePassword = useCallback(async (input: api.ChangePasswordInput) => {
    await api.changePassword(input);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, register, logout, changePassword, refresh }),
    [user, loading, login, register, logout, changePassword, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return context;
}
