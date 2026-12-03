import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setUnauthorizedHandler, tokenStore } from '@/lib/api';
import { authService } from '@/services/auth.service';
import { useTheme } from '@/features/theme/context';
import type { User } from '@/types';
import { setTimestampMode } from '@/utils/format';
import { AuthContext, REMEMBER_KEY, type AuthContextValue } from './context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>(() => (tokenStore.get() ? 'loading' : 'anonymous'));
  const queryClient = useQueryClient();
  const { setPreference } = useTheme();

  const setUser = useCallback(
    (u: User) => {
      setUserState(u);
      setStatus('authenticated');
      if (u.preferences?.theme) setPreference(u.preferences.theme);
      setTimestampMode(u.preferences?.dateFormat ?? 'relative');
    },
    [setPreference],
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    setUserState(null);
    setStatus('anonymous');
    setTimestampMode('relative');
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUserState(null);
      setStatus('anonymous');
      queryClient.clear();
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  useEffect(() => {
    if (!tokenStore.get()) return;
    authService
      .me()
      .then(setUser)
      .catch(() => {
        tokenStore.clear();
        setStatus('anonymous');
      });
  }, [setUser]);

  const login = useCallback<AuthContextValue['login']>(
    async (email, password, remember) => {
      const res = await authService.login({ email, password });
      if (remember) localStorage.setItem(REMEMBER_KEY, email);
      else localStorage.removeItem(REMEMBER_KEY);
      tokenStore.set(res.token);
      setUser(res.user);
    },
    [setUser],
  );

  const register = useCallback<AuthContextValue['register']>(
    async (input) => {
      const res = await authService.register(input);
      tokenStore.set(res.token);
      setUser(res.user);
    },
    [setUser],
  );

  const value = useMemo(() => ({ user, status, login, register, logout, setUser }), [user, status, login, register, logout, setUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

