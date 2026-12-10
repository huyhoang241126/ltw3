import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ChefHat,
  Coffee,
  FolderTree,
  LayoutDashboard,
  Menu,
  QrCode,
  Receipt,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { ThemeScopeContext, useApplyTheme } from '../hooks/useTheme';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { cn } from '../utils/cn';
import { SHOP_NAME } from '../utils/env';

const NAV_ITEMS = [
  { to: '/admin', end: true, label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/admin/menu', end: false, label: 'Quản lý món', icon: Utensils },
  { to: '/admin/categories', end: false, label: 'Danh mục', icon: FolderTree },
  { to: '/admin/tables', end: false, label: 'Bàn & Mã QR', icon: QrCode },
  { to: '/admin/orders', end: false, label: 'Đơn hàng', icon: Receipt },
  { to: '/admin/users', end: false, label: 'Người dùng', icon: Users },
] as const;

export function AdminLayout() {
  useApplyTheme('app');
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <>
      <div className="flex items-center justify-between gap-2 px-4 py-4">
        <Link to="/" className="flex items-center gap-2.5 font-extrabold text-coffee-700 dark:text-coffee-200">
          <span className="flex size-9 items-center justify-center rounded-xl bg-coffee-600 text-white">
            <Coffee className="size-5" aria-hidden />
          </span>
          <span>{SHOP_NAME} · Quản trị</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex size-10 items-center justify-center rounded-xl hover:bg-stone-100 lg:hidden dark:hover:bg-stone-800"
          aria-label="Đóng thanh điều hướng"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label="Điều hướng quản trị">
        {NAV_ITEMS.map(({ to, end, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-coffee-600 text-white'
                  : 'text-stone-700 hover:bg-coffee-100 dark:text-stone-200 dark:hover:bg-stone-800',
              )
            }
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-stone-200 p-3 dark:border-stone-800">
        <Link
          to="/kitchen"
          className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-stone-700 hover:bg-coffee-100 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          <ChefHat className="size-5 text-orange-500" aria-hidden />
          Mở màn hình Bếp
        </Link>
      </div>
    </>
  );

  return (
    <ThemeScopeContext.Provider value="app">
      <div className="flex min-h-screen bg-coffee-50 dark:bg-stone-950">
        {/* Sidebar desktop */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-stone-200 bg-white lg:flex dark:border-stone-800 dark:bg-stone-900">
          {navContent}
        </aside>

        {/* Sidebar mobile */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} aria-hidden />
            <aside className="relative flex w-64 flex-col bg-white shadow-xl dark:bg-stone-900">{navContent}</aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-2 dark:border-stone-800 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex size-11 items-center justify-center rounded-xl hover:bg-stone-100 lg:hidden dark:hover:bg-stone-800"
              aria-label="Mở menu quản trị"
            >
              <Menu className="size-5" aria-hidden />
            </button>
            <p className="text-sm font-medium text-stone-500 dark:text-stone-400">
              Hệ thống gọi món qua mã QR · Nhóm 8
            </p>
            <ThemeToggle />
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </ThemeScopeContext.Provider>
  );
}
