import { Link, NavLink, Outlet } from 'react-router-dom';
import { ChefHat, Database, Home } from 'lucide-react';
import { ThemeScopeContext, useApplyTheme } from '../hooks/useTheme';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { cn } from '../utils/cn';

/** Màn hình bếp: mặc định giao diện tối, chữ lớn, tương phản cao */
export function KitchenLayout() {
  useApplyTheme('kitchen');
  return (
    <ThemeScopeContext.Provider value="kitchen">
      <div className="flex min-h-screen flex-col bg-stone-100 text-stone-900 dark:bg-stone-950 dark:text-stone-50">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-300 bg-white px-4 py-2 dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-bold text-coffee-700 hover:bg-stone-100 dark:text-coffee-300 dark:hover:bg-stone-800">
              <Home className="size-5" aria-hidden />
              <span className="hidden sm:inline">Trang chủ</span>
            </Link>
            <span className="inline-flex items-center gap-2 text-lg font-extrabold">
              <ChefHat className="size-6 text-orange-500" aria-hidden /> Màn hình Bếp (KDS)
            </span>
          </div>
          <nav className="flex items-center gap-1" aria-label="Điều hướng bếp">
            <NavLink
              to="/kitchen"
              end
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold',
                  isActive
                    ? 'bg-coffee-600 text-white'
                    : 'hover:bg-stone-100 dark:hover:bg-stone-800',
                )
              }
            >
              <ChefHat className="size-4" aria-hidden /> Phiếu chế biến
            </NavLink>
            <NavLink
              to="/kitchen/events"
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold',
                  isActive
                    ? 'bg-coffee-600 text-white'
                    : 'hover:bg-stone-100 dark:hover:bg-stone-800',
                )
              }
            >
              <Database className="size-4" aria-hidden /> Sự kiện đã xử lý
            </NavLink>
            <ThemeToggle />
          </nav>
        </div>
        <main className="flex-1 p-3 sm:p-4">
          <Outlet />
        </main>
      </div>
    </ThemeScopeContext.Provider>
  );
}
