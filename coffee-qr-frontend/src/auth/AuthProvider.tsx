import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { env } from '../utils/env';
import { isRecord, readJson, removeKey, storageKeys } from '../utils/storage';
import { AuthContext, type AuthContextValue } from './authContext';
import { ROLES, type AuthUser, type Role } from './roles';
import { clearAuthToken, onUnauthorized } from './tokenStore';

const isAuthUser = (v: unknown): v is AuthUser =>
  isRecord(v) && typeof v.username === 'string' && (ROLES as readonly string[]).includes(String(v.role));

/**
 * KHUNG xác thực cho giai đoạn JWT (auth-service chưa có).
 * Khi VITE_AUTH_ENABLED=false: mọi route đều mở, không kiểm tra role.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(() => readJson(storageKeys.authUser, isAuthUser));

  const logout = useCallback(() => {
    clearAuthToken();
    removeKey(storageKeys.authUser);
    setUser(null);
  }, []);

  // 401 từ API → xóa token và về /login
  useEffect(
    () =>
      onUnauthorized(() => {
        logout();
        navigate('/login', { replace: true });
      }),
    [logout, navigate],
  );

  const login = useCallback(async (username: string, password: string) => {
    void username;
    void password;
    // TODO(giai đoạn JWT): gọi auth-service, lưu token bằng setAuthToken() và user vào storage
    throw new Error('Chức năng đăng nhập sẽ có ở giai đoạn JWT (auth-service chưa triển khai)');
  }, []);

  const hasRole = useCallback(
    (roles: readonly Role[]) => !env.authEnabled || (user !== null && roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      enabled: env.authEnabled,
      user,
      isAuthenticated: !env.authEnabled || user !== null,
      hasRole,
      login,
      logout,
    }),
    [user, hasRole, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
