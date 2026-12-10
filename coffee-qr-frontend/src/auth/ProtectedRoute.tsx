import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from './authContext';
import type { Role } from './roles';

/** Chặn route theo role. Khi VITE_AUTH_ENABLED=false thì cho qua. */
export function ProtectedRoute({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { enabled, isAuthenticated, hasRole } = useAuth();
  const location = useLocation();
  if (!enabled) return <>{children}</>;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!hasRole(roles)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <ShieldAlert className="size-12 text-red-600" aria-hidden />
        <h1 className="text-xl font-bold">Không có quyền truy cập</h1>
        <p className="text-stone-500">Tài khoản của bạn không được phép mở trang này.</p>
      </div>
    );
  }
  return <>{children}</>;
}
