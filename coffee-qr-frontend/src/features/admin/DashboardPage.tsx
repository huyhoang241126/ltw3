import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, ChefHat, ExternalLink, QrCode, Receipt, RotateCw } from 'lucide-react';
import { useKitchenTicketSource } from '../../hooks/sources/kitchenTicketSource';
import { useOrders } from '../../hooks/useOrders';
import { useTables } from '../../hooks/useTables';
import { TICKET_STATUSES, type TicketStatus } from '../../types/kitchen';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { OrderStatusBadge } from '../../components/ui/OrderStatusBadge';
import { TICKET_STATUS_META } from '../kitchen/ticketStatus';
import { EUREKA_URL, RABBITMQ_URL } from '../../utils/env';
import { formatCurrency, formatDateTime } from '../../utils/format';

export function DashboardPage() {
  const orders = useOrders({ refetchInterval: 10000 });
  const tickets = useKitchenTicketSource({ intervalMs: 10000 });
  const tables = useTables();

  const stats = useMemo(() => {
    const orderList = orders.data ?? [];
    const totalRevenue = orderList.reduce((sum, o) => sum + o.totalAmount, 0);
    const recentOrders = [...orderList].sort((a, b) => b.id - a.id).slice(0, 5);

    const ticketCounts: Record<TicketStatus, number> = {
      NEW: 0,
      CONFIRMED: 0,
      PREPARING: 0,
      READY: 0,
      CANCELLED: 0,
    };
    const ticketByOrderId = new Map<number, TicketStatus>();
    for (const t of tickets.data ?? []) {
      ticketCounts[t.status] += 1;
      ticketByOrderId.set(t.orderId, t.status);
    }

    const tableList = tables.data ?? [];
    const activeTables = tableList.filter((t) => t.status === 'SERVING').length;
    const tableCodeById = new Map<number, string>();
    for (const t of tableList) tableCodeById.set(t.id, t.code);

    return {
      totalOrders: orderList.length,
      totalRevenue,
      recentOrders,
      ticketCounts,
      ticketByOrderId,
      activeTables,
      totalTables: tableList.length,
      tableCodeById,
    };
  }, [orders.data, tickets.data, tables.data]);

  const isLoading = orders.isPending || tables.isPending;
  const hardError = orders.isError ? orders.error : tables.isError ? tables.error : null;

  const refreshAll = () => {
    void orders.refetch();
    void tickets.refetch();
    void tables.refetch();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Bảng điều khiển</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Tổng hợp số liệu thời gian thực từ các dịch vụ qua API Gateway
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={EUREKA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-coffee-300 bg-white px-3 text-sm font-semibold text-coffee-800 hover:bg-coffee-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          >
            Eureka (:8761) <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <a
            href={RABBITMQ_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-coffee-300 bg-white px-3 text-sm font-semibold text-coffee-800 hover:bg-coffee-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          >
            RabbitMQ UI (:15672) <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <Button
            variant="secondary"
            size="sm"
            onClick={refreshAll}
            loading={orders.isFetching || tickets.isFetching || tables.isFetching}
            icon={<RotateCw className="size-4" aria-hidden />}
          >
            Làm mới
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : hardError ? (
        <ErrorState error={hardError} onRetry={refreshAll} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<Receipt className="size-6" aria-hidden />}
              label="Tổng số đơn"
              value={String(stats.totalOrders)}
              sub="Từ order-service"
            />
            <StatCard
              icon={<Banknote className="size-6" aria-hidden />}
              label="Tổng doanh thu"
              value={formatCurrency(stats.totalRevenue)}
              sub="Cộng total_amount các đơn"
            />
            <StatCard
              icon={<QrCode className="size-6" aria-hidden />}
              label="Bàn đang phục vụ"
              value={`${stats.activeTables} / ${stats.totalTables}`}
              sub="Từ table-service"
            />
            <StatCard
              icon={<ChefHat className="size-6" aria-hidden />}
              label="Phiếu bếp đang mở"
              value={
                tickets.isError
                  ? 'Mất kết nối'
                  : String(stats.ticketCounts.NEW + stats.ticketCounts.CONFIRMED + stats.ticketCounts.PREPARING)
              }
              sub="NEW + CONFIRMED + PREPARING"
            />
          </div>

          <section className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
            <h2 className="mb-3 font-bold">Số phiếu bếp theo trạng thái</h2>
            {tickets.isError ? (
              <p className="text-sm text-red-600 dark:text-red-400">
                Không kết nối được kitchen-service — các chỉ số đơn và bàn vẫn hoạt động bình thường.
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {TICKET_STATUSES.map((status) => {
                  const meta = TICKET_STATUS_META[status];
                  return (
                    <div
                      key={status}
                      className="flex min-w-36 items-center justify-between gap-3 rounded-xl border border-stone-200 px-4 py-3 dark:border-stone-800"
                    >
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="text-xl font-extrabold">{stats.ticketCounts[status]}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">5 đơn hàng mới nhất</h2>
              <Link to="/admin/orders" className="text-sm font-semibold text-coffee-700 hover:underline dark:text-coffee-300">
                Xem tất cả
              </Link>
            </div>
            {stats.recentOrders.length === 0 ? (
              <EmptyState title="Chưa có đơn hàng nào" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
                      <th className="py-2 pr-4">Mã đơn</th>
                      <th className="py-2 pr-4">Khách hàng</th>
                      <th className="py-2 pr-4">Bàn</th>
                      <th className="py-2 pr-4">Trạng thái đơn</th>
                      <th className="py-2 pr-4">Tổng tiền</th>
                      <th className="py-2">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {stats.recentOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 pr-4 font-bold">#{o.id}</td>
                        <td className="py-2.5 pr-4">{o.customerName ?? '—'}</td>
                        <td className="py-2.5 pr-4">
                          {o.tableId ? `Bàn ${stats.tableCodeById.get(o.tableId) ?? `#${o.tableId}`}` : 'ONLINE'}
                        </td>
                        <td className="py-2.5 pr-4">
                          <OrderStatusBadge status={o.status} />
                        </td>
                        <td className="py-2.5 pr-4 font-semibold">{formatCurrency(o.totalAmount)}</td>
                        <td className="py-2.5 whitespace-nowrap text-stone-500">{formatDateTime(o.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-coffee-100 text-coffee-700 dark:bg-stone-800 dark:text-coffee-300">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-stone-500 dark:text-stone-400">{label}</p>
        <p className="truncate text-2xl font-extrabold">{value}</p>
        <p className="text-xs text-stone-400">{sub}</p>
      </div>
    </div>
  );
}
