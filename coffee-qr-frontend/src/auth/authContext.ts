import { createContext, useContext } from 'react';
import type { AuthUser, Role } from './roles';

export interface AuthContextValue {
  enabled: boolean;
  user: AuthUser | null;
  isAuthenticated: boolean;
  hasRole: (roles: readonly Role[]) => boolean;
  /** Giai đoạn JWT: gọi POST /auth/login của auth-service */
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong <AuthProvider>');
  return ctx;
}
