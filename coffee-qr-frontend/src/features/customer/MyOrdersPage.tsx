import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, ClipboardList } from 'lucide-react';
import { getOrder } from '../../api/orderApi';
import { queryKeys } from '../../api/queryKeys';
import { useKitchenTicketSource } from '../../hooks/sources/kitchenTicketSource';
import { useMyOrders } from '../../hooks/useMyOrders';
import type { KitchenTicket } from '../../types/kitchen';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { TicketStatusBadge } from '../../components/ui/TicketStatusBadge';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { useCustomerContext } from './customerContext';

export function MyOrdersPage() {
  const { tableId, session } = useCustomerContext();
  const { orderIds } = useMyOrders(tableId, session.sessionId);

  const orderQueries = useQueries({
    queries: orderIds.map((id) => ({
      queryKey: queryKeys.order(id),
      queryFn: () => getOrder(id),
    })),
  });

  const ticketsQuery = useKitchenTicketSource({
    enabled: orderIds.length > 0,
    intervalMs: 5000,
  });

  const ticketByOrderId = useMemo(() => {
    const map = new Map<number, KitchenTicket>();
    for (const t of ticketsQuery.data ?? []) map.set(t.orderId, t);
    return map;
  }, [ticketsQuery.data]);

  const isLoading = orderQueries.some((q) => q.isPending);
  const firstError = orderQueries.find((q) => q.isError);
  const orders = orderQueries.flatMap((q) => (q.data ? [q.data] : []));

  return (
    <div className="space-y-4 px-3 pb-12 pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          to={`/t/${tableId}/menu`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-coffee-700 hover:bg-coffee-100 dark:text-coffee-300 dark:hover:bg-stone-800"
        >
          <ArrowLeft className="size-4" aria-hidden /> Thực đơn
        </Link>
        <h1 className="text-lg font-bold">Đơn của tôi · Bàn {session.tableCode}</h1>
      </div>

      {orderIds.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-10" aria-hidden />}
          title="Chưa có đơn nào trong phiên này"
          description="Sau khi đặt món, bạn có thể theo dõi tiến trình pha chế tại đây."
          action={
            <Link
              to={`/t/${tableId}/menu`}
              className="inline-flex min-h-11 items-center rounded-xl bg-coffee-600 px-4 text-sm font-semibold text-white hover:bg-coffee-700"
            >
              Chọn món ngay
            </Link>
          }
        />
      ) : isLoading ? (
        <SkeletonList count={3} />
      ) : firstError ? (
        <ErrorState
          error={firstError.error}
          onRetry={() => orderQueries.forEach((q) => void q.refetch())}
        />
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => {
            const ticket = ticketByOrderId.get(order.id) ?? null;
            const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);
            return (
              <li key={order.id}>
                <Link
                  to={`/t/${tableId}/orders/${order.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-coffee-100 hover:ring-coffee-300 dark:bg-stone-900 dark:ring-stone-800"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">Đơn #{order.id}</span>
                      <TicketStatusBadge status={ticket?.status ?? null} />
                    </div>
                    <p className="truncate text-sm text-stone-600 dark:text-stone-400">
                      {itemCount} món · {order.items.map((i) => i.productName).join(', ')}
                    </p>
                    <p className="text-xs text-stone-500">{formatDateTime(order.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="font-bold text-coffee-700 dark:text-coffee-300">
                      {formatCurrency(order.totalAmount)}
                    </span>
                    <ChevronRight className="size-5 text-stone-400" aria-hidden />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
