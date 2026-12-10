import { useApplyTheme } from '../../hooks/useTheme';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChefHat, Coffee, LayoutDashboard, QrCode } from 'lucide-react';
import { useTables } from '../../hooks/useTables';
import { Skeleton } from '../../components/ui/Skeleton';
import { ErrorState } from '../../components/ui/ErrorState';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { SHOP_NAME } from '../../utils/env';

/** Trang chọn vai trò phục vụ demo */
export function RoleSelectPage() {
  useApplyTheme('app');
  const tables = useTables();
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-coffee-600 text-white">
            <Coffee className="size-7" aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-bold">{SHOP_NAME} · Gọi món qua mã QR</h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">Đồ án Lập trình Web (Microservice) · Nhóm 8 · CCQ2411E</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <RoleCard to="#khach" icon={<QrCode className="size-8" aria-hidden />} title="Khách" desc="Quét QR, gọi món, theo dõi đơn" />
        <RoleCard to="/kitchen" icon={<ChefHat className="size-8" aria-hidden />} title="Bếp" desc="Màn hình KDS nhận và xử lý phiếu" />
        <RoleCard to="/admin" icon={<LayoutDashboard className="size-8" aria-hidden />} title="Quản trị" desc="Món, danh mục, bàn, đơn, người dùng" />
      </div>

      <section id="khach" className="mt-10 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
        <h2 className="text-lg font-bold">Giả lập khách quét mã QR</h2>
        <p className="mb-4 text-sm text-stone-500 dark:text-stone-400">
          Mỗi liên kết chứa đúng <code>qr_secret</code> lấy từ GET /tables, giống như mã in trên bàn.
        </p>
        {tables.isPending && <Skeleton className="h-12 w-full" />}
        {tables.isError && <ErrorState error={tables.error} onRetry={() => void tables.refetch()} />}
        {tables.data && (
          <div className="flex flex-wrap gap-2">
            {tables.data.map((t) => (
              <Link
                key={t.id}
                to={`/t/${t.id}?s=${encodeURIComponent(t.qrSecret)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-coffee-300 px-4 font-semibold hover:bg-coffee-100 dark:border-stone-600 dark:hover:bg-stone-800"
              >
                <QrCode className="size-4" aria-hidden /> Bàn {t.code}
                <span className="text-xs font-normal text-stone-500">({t.status === 'SERVING' ? 'đang phục vụ' : 'trống'})</span>
              </Link>
            ))}
            <Link
              to="/t/1?s=sai-ma-qr"
              className="inline-flex min-h-11 items-center rounded-xl border border-dashed border-red-300 px-4 text-sm text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950"
            >
              Thử mã QR sai
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}

function RoleCard({ to, icon, title, desc }: { to: string; icon: ReactNode; title: string; desc: string }) {
  const className =
    'flex flex-col gap-2 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-coffee-100 transition hover:-translate-y-0.5 hover:shadow-md dark:bg-stone-900 dark:ring-stone-800';
  const content = (
    <>
      <span className="text-coffee-600 dark:text-coffee-300">{icon}</span>
      <span className="text-lg font-bold">{title}</span>
      <span className="text-sm text-stone-500 dark:text-stone-400">{desc}</span>
    </>
  );
  return to.startsWith('#') ? (
    <a href={to} className={className}>
      {content}
    </a>
  ) : (
    <Link to={to} className={className}>
      {content}
    </Link>
  );
}
