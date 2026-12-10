import { Badge, type BadgeTone } from './Badge';

const ORDER_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Chờ chế biến (PENDING)', tone: 'blue' },
  CONFIRMED: { label: 'Đã xác nhận (CONFIRMED)', tone: 'coffee' },
  PREPARING: { label: 'Đang pha chế (PREPARING)', tone: 'orange' },
  READY: { label: 'Sẵn sàng (READY)', tone: 'green' },
  SERVED: { label: 'Đã phục vụ (SERVED)', tone: 'green' },
  PAID: { label: 'Đã thanh toán (PAID)', tone: 'green' },
  CANCELLED: { label: 'Đã hủy (CANCELLED)', tone: 'red' },
};

/** Hiển thị orders.status thật từ order-service (đồng bộ qua RabbitMQ từ bếp) */
export function OrderStatusBadge({ status }: { status: string }) {
  const key = status.toUpperCase();
  const meta = ORDER_STATUS_META[key] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
