import { useMemo, useState } from 'react';
import { Receipt, RotateCw, Search } from 'lucide-react';
import { useKitchenTicketSource } from '../../hooks/sources/kitchenTicketSource';
import { useOrder, useOrders } from '../../hooks/useOrders';
import { useTables } from '../../hooks/useTables';
import type { KitchenTicket } from '../../types/kitchen';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { inputClass } from '../../components/ui/fieldStyles';
import { SkeletonList } from '../../components/ui/Skeleton';
import { OrderStatusBadge } from '../../components/ui/OrderStatusBadge';
import { TicketStatusBadge } from '../../components/ui/TicketStatusBadge';
import { formatCurrency, formatDateTime, normalizeText } from '../../utils/format';

export function OrdersManagePage() {
  const orders = useOrders({ refetchInterval: 10000 });
  const tickets = useKitchenTicketSource({ intervalMs: 10000 });
  const tables = useTables();

  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const ticketByOrderId = useMemo(() => {
    const map = new Map<number, KitchenTicket>();
    for (const t of tickets.data ?? []) map.set(t.orderId, t);
    return map;
  }, [tickets.data]);

  const tableCodeById = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of tables.data ?? []) map.set(t.id, t.code);
    return map;
  }, [tables.data]);

  const filtered = useMemo(() => {
    const q = normalizeText(keyword);
    return [...(orders.data ?? [])]
      .sort((a, b) => b.id - a.id)
      .filter((o) => {
        if (!q) return true;
        const tableLabel = o.tableId ? tableCodeById.get(o.tableId) ?? '' : '';
        return (
          String(o.id).includes(q) ||
          normalizeText(o.customerName ?? '').includes(q) ||
          normalizeText(tableLabel).includes(q)
        );
      });
  }, [orders.data, keyword, tableCodeById]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Đơn hàng</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Mới nhất trước · bấm vào dòng để mở chi tiết đơn và trạng thái bếp
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void orders.refetch();
            void tickets.refetch();
          }}
          loading={orders.isFetching}
          icon={<RotateCw className="size-4" aria-hidden />}
        >
          Làm mới
        </Button>
      </div>

      <label className="relative block max-w-md">
        <span className="sr-only">Tìm đơn theo ID, tên khách hoặc mã bàn</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          type="search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm theo mã đơn, tên khách, bàn..."
          className={`${inputClass} pl-10`}
        />
      </label>

      {orders.isPending ? (
        <SkeletonList count={5} className="h-14" />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} retrying={orders.isFetching} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Receipt className="size-10" aria-hidden />} title="Không có đơn hàng nào" />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-stone-900">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Khách</th>
                <th className="px-4 py-3">Bàn</th>
                <th className="px-4 py-3">Số món</th>
                <th className="px-4 py-3">Trạng thái đơn</th>
                <th className="px-4 py-3">Tổng tiền</th>
                <th className="px-4 py-3">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {filtered.map((order) => {
                const ticket = ticketByOrderId.get(order.id) ?? null;
                const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);
                const code = order.tableId ? tableCodeById.get(order.tableId) : ticket?.tableCode;
                const tableText = code ? `Bàn ${code}` : order.tableId ? `Bàn #${order.tableId}` : 'ONLINE';
                return (
                  <tr
                    key={order.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => setSelectedId(order.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(order.id);
                      }
                    }}
                    className="cursor-pointer hover:bg-coffee-50 focus:bg-coffee-50 dark:hover:bg-stone-800/60 dark:focus:bg-stone-800/60"
                  >
                    <td className="px-4 py-3 font-bold">#{order.id}</td>
                    <td className="px-4 py-3 font-medium">{order.customerName ?? '—'}</td>
                    <td className="px-4 py-3">{tableText}</td>
                    <td className="px-4 py-3">{itemCount} món</td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 font-bold">{formatCurrency(order.totalAmount)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-stone-500">{formatDateTime(order.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <OrderDetailDrawer
        orderId={selectedId}
        ticket={selectedId ? ticketByOrderId.get(selectedId) ?? null : null}
        tableCodeById={tableCodeById}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}

function OrderDetailDrawer({
  orderId,
  ticket,
  tableCodeById,
  onClose,
}: {
  orderId: number | null;
  ticket: KitchenTicket | null;
  tableCodeById: ReadonlyMap<number, string>;
  onClose: () => void;
}) {
  // Gọi GET /orders/{id} trực tiếp khi mở ngăn kéo chi tiết
  const detail = useOrder(orderId);

  return (
    <Drawer open={orderId !== null} onClose={onClose} title={orderId ? `Chi tiết đơn #${orderId}` : 'Chi tiết đơn'}>
      {detail.isPending ? (
        <SkeletonList count={4} />
      ) : detail.isError || !detail.data ? (
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      ) : (
        <div className="space-y-4 text-sm">
          <dl className="space-y-2 rounded-xl bg-stone-50 p-3 dark:bg-stone-800/60">
            <div className="flex justify-between gap-2">
              <dt className="text-stone-500">Khách hàng</dt>
              <dd className="font-semibold">
                {detail.data.customerName ?? '—'}
                {detail.data.userId ? ` (user #${detail.data.userId})` : ''}
              </dd>
            </div>
            {detail.data.customerPhone && (
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Điện thoại</dt>
                <dd>{detail.data.customerPhone}</dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="text-stone-500">Bàn</dt>
              <dd>
                {detail.data.tableId
                  ? `Bàn ${tableCodeById.get(detail.data.tableId) ?? `#${detail.data.tableId}`}${
                      detail.data.sessionId ? ` (phiên #${detail.data.sessionId})` : ''
                    }`
                  : 'ONLINE (không gắn bàn)'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-stone-500">Thời gian đặt</dt>
              <dd>{formatDateTime(detail.data.createdAt)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-stone-500">Trạng thái đơn (order_db)</dt>
              <dd>
                <OrderStatusBadge status={detail.data.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-stone-500">Phiếu bếp (kitchen_db)</dt>
              <dd>
                <TicketStatusBadge status={ticket?.status ?? null} />
              </dd>
            </div>
            {ticket && (
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Phiếu bếp</dt>
                <dd className="font-mono text-xs">#{ticket.id}</dd>
              </div>
            )}
          </dl>

          <div>
            <h3 className="mb-2 font-bold">Danh sách món (snapshot lúc đặt)</h3>
            <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-3 dark:divide-stone-800 dark:border-stone-800">
              {detail.data.items.map((item) => (
                <li key={item.id} className="py-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">
                      {item.quantity} × {item.productName}
                    </span>
                    <span className="font-bold">{formatCurrency(item.lineTotal)}</span>
                  </div>
                  <p className="text-xs text-stone-500">
                    Đơn giá: {formatCurrency(item.unitPrice)} · product_id #{item.productId}
                  </p>
                  {item.note && (
                    <p className="mt-1 inline-block rounded bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-900 dark:bg-yellow-900/50 dark:text-yellow-100">
                      Ghi chú: {item.note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-baseline justify-between border-t border-stone-200 pt-3 dark:border-stone-800">
            <span className="font-bold">Tổng tiền</span>
            <span className="text-xl font-extrabold text-coffee-700 dark:text-coffee-300">
              {formatCurrency(detail.data.totalAmount)}
            </span>
          </div>
        </div>
      )}
    </Drawer>
  );
}
