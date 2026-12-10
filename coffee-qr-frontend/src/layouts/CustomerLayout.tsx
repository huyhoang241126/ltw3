import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { ClipboardList, Coffee, QrCode } from 'lucide-react';
import { useApplyTheme, ThemeScopeContext } from '../hooks/useTheme';
import { useTableSession } from '../hooks/useTableSession';
import { useCustomer } from '../hooks/useCustomer';
import { StatusPage } from '../features/common/StatusPage';
import { WelcomeForm } from '../features/customer/WelcomeForm';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ErrorState';
import type { CustomerOutletContext } from '../features/customer/customerContext';
import { cn } from '../utils/cn';

/** Khung trang khách (mobile-first): kiểm tra phiên bàn + nhận diện khách */
export function CustomerLayout() {
  useApplyTheme('app');
  const tableId = Number(useParams().tableId);
  const { session } = useTableSession(tableId);
  const customer = useCustomer();

  if (!session) {
    return (
      <StatusPage
        icon={<QrCode className="size-10" aria-hidden />}
        title="Chưa mở phiên bàn"
        description="Vui lòng quét mã QR dán trên bàn để bắt đầu gọi món."
      />
    );
  }
  if (customer.needsIdentity) return <WelcomeForm tableCode={session.tableCode} />;
  if (customer.isChecking)
    return (
      <div className="mx-auto max-w-md p-4">
        <SkeletonList count={5} />
      </div>
    );
  if (!customer.user)
    return (
      <div className="mx-auto max-w-md p-4">
        <ErrorState error={customer.error} onRetry={() => void customer.refetch()} />
      </div>
    );

  const context: CustomerOutletContext = { tableId, session, user: customer.user };

  return (
    <ThemeScopeContext.Provider value="app">
      <div className="mx-auto min-h-screen max-w-2xl bg-coffee-50 dark:bg-stone-950">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-coffee-600 px-3 py-2 text-white shadow">
          <Link to={`/t/${tableId}/menu`} className="flex min-h-11 min-w-0 items-center gap-2">
            <Coffee className="size-6 shrink-0" aria-hidden />
            <span className="truncate text-sm font-medium">
              Xin chào, <strong>{customer.user.fullName}</strong> · Bàn {session.tableCode}
            </span>
          </Link>
          <nav className="flex shrink-0 items-center">
            <NavLink
              to={`/t/${tableId}/orders`}
              className={({ isActive }) =>
                cn('inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold hover:bg-white/10', isActive && 'bg-white/15')
              }
            >
              <ClipboardList className="size-5" aria-hidden />
              <span className="hidden min-[400px]:inline">Đơn của tôi</span>
              <span className="sr-only min-[400px]:hidden">Đơn của tôi</span>
            </NavLink>
            <ThemeToggle className="text-white" />
          </nav>
        </header>
        <Outlet context={context} />
      </div>
    </ThemeScopeContext.Provider>
  );
}
