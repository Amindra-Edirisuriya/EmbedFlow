import { createContext, useContext } from 'react';
import type { User } from '@/types';

export interface AuthContextValue {
  user: User | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  register: (input: { name: string; email: string; password: string; includeDemoData: boolean }) => Promise<void>;
  logout: () => void;
  setUser: (u: User) => void;
}
export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export const REMEMBER_KEY = 'ef-remember-email';
export const rememberedEmail = () => localStorage.getItem(REMEMBER_KEY) ?? '';
