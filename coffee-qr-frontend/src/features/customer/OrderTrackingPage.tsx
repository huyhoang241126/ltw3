import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PlusCircle, WifiOff } from 'lucide-react';
import { useOrderTracking } from '../../hooks/useOrderTracking';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { useCustomerContext } from './customerContext';
import { OrderStepper } from './OrderStepper';

/** Chừa sẵn chỗ cho payment-service ở giai đoạn sau; ẩn khi chưa có API */
const PAYMENT_ENABLED = false;

export function OrderTrackingPage() {
  const { tableId, session } = useCustomerContext();
  const orderId = Number(useParams().id);
  const tracking = useOrderTracking(orderId);

  if (tracking.isOrderLoading) {
    return (
      <div className="p-3">
        <SkeletonList count={4} />
      </div>
    );
  }

  if (tracking.orderError || !tracking.order) {
    return (
      <div className="space-y-3 p-3">
        <ErrorState error={tracking.orderError} title="Không tải được đơn hàng" onRetry={tracking.refetchOrder} />
        <Link to={`/t/${tableId}/orders`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-coffee-700">
          <ArrowLeft className="size-4" aria-hidden /> Về danh sách đơn của tôi
        </Link>
      </div>
    );
  }

  const { order } = tracking;

  return (
    <div className="space-y-4 px-3 pb-12 pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          to={`/t/${tableId}/orders`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-coffee-700 hover:bg-coffee-100 dark:text-coffee-300 dark:hover:bg-stone-800"
        >
          <ArrowLeft className="size-4" aria-hidden /> Đơn của tôi
        </Link>
        <Link
          to={`/t/${tableId}/menu`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-coffee-100 px-3 text-sm font-semibold text-coffee-800 hover:bg-coffee-200 dark:bg-stone-800 dark:text-coffee-200"
        >
          <PlusCircle className="size-4" aria-hidden /> Gọi thêm món
        </Link>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-coffee-100 dark:bg-stone-900 dark:ring-stone-800">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
          <div>
            <h1 className="text-lg font-bold">Đơn #{order.id}</h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Bàn {session.tableCode} · Đặt lúc {formatDateTime(order.createdAt)}
            </p>
          </div>
          {!tracking.isFinished && (
            <span className="text-xs text-stone-500 dark:text-stone-400">Tự cập nhật mỗi 5 giây</span>
          )}
        </div>

        {tracking.kitchenUnavailable && !tracking.ticket && (
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-yellow-50 px-3 py-2 text-xs text-yellow-900 dark:bg-yellow-950/50 dark:text-yellow-100">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            <span>Đang chờ kết nối dịch vụ bếp — đơn của bạn đã được lưu an toàn.</span>
          </div>
        )}

        <OrderStepper stage={tracking.stage} />
      </section>

      {PAYMENT_ENABLED && (
        <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-stone-900">
          <h2 className="font-bold">Thanh toán</h2>
          <p className="text-sm text-stone-500">Trạng thái thanh toán từ payment-service sẽ hiển thị tại đây.</p>
        </section>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-coffee-100 dark:bg-stone-900 dark:ring-stone-800">
        <h2 className="mb-3 font-bold">Chi tiết món đã đặt</h2>
        <ul className="divide-y divide-stone-100 dark:divide-stone-800">
          {order.items.map((item) => (
            <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">
                  {item.quantity} × {item.productName}
                </span>
                <span className="font-semibold">{formatCurrency(item.lineTotal)}</span>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">Đơn giá: {formatCurrency(item.unitPrice)}</p>
              {item.note && (
                <p className="mt-1 inline-block rounded-lg bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-900 dark:bg-yellow-900/50 dark:text-yellow-100">
                  Ghi chú: {item.note}
                </p>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-stone-200 pt-3 dark:border-stone-700">
          <span className="font-semibold">Tổng cộng (máy chủ xác nhận)</span>
          <span className="text-xl font-extrabold text-coffee-700 dark:text-coffee-300">
            {formatCurrency(order.totalAmount)}
          </span>
        </div>
      </section>
    </div>
  );
}
