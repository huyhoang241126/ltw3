import { useMemo } from 'react';
import { useOrder } from './useOrders';
import { useKitchenTicketSource } from './sources/kitchenTicketSource';
import { TERMINAL_STATUSES } from '../features/kitchen/ticketStatus';
import type { KitchenTicket, TicketStatus } from '../types/kitchen';
import type { Order } from '../types/order';

export const ORDER_TRACKING_POLL_MS = 5000;

/** Giai đoạn hiển thị cho khách. PENDING_KITCHEN = chưa có phiếu bếp */
export type TrackingStage = 'PENDING_KITCHEN' | TicketStatus;

export interface OrderTracking {
  order: Order | undefined;
  isOrderLoading: boolean;
  orderError: unknown;
  refetchOrder: () => void;
  ticket: KitchenTicket | null;
  stage: TrackingStage;
  isFinished: boolean;
  /** Lần gần nhất tải phiếu bếp bị lỗi (kitchen-service sập) */
  kitchenUnavailable: boolean;
}

const findTicket = (tickets: KitchenTicket[] | undefined, orderId: number) =>
  tickets?.find((t) => t.orderId === orderId) ?? null;

/**
 * Theo dõi một đơn: chi tiết đơn từ order-service, trạng thái từ kitchen-service
 * (lọc phía client theo orderId vì backend chưa có API lọc).
 * UI chỉ phụ thuộc giao diện OrderTracking, nên thay polling bằng SSE không ảnh hưởng UI.
 */
export function useOrderTracking(orderId: number): OrderTracking {
  const orderQuery = useOrder(orderId);

  const ticketQuery = useKitchenTicketSource({
    enabled: orderId > 0,
    retry: 0,
    intervalMs: (tickets) => {
      const ticket = findTicket(tickets, orderId);
      return ticket && TERMINAL_STATUSES.includes(ticket.status) ? false : ORDER_TRACKING_POLL_MS;
    },
  });

  const ticket = useMemo(() => findTicket(ticketQuery.data, orderId), [ticketQuery.data, orderId]);
  const stage: TrackingStage = ticket ? ticket.status : 'PENDING_KITCHEN';

  return {
    order: orderQuery.data,
    isOrderLoading: orderQuery.isPending,
    orderError: orderQuery.error,
    refetchOrder: () => void orderQuery.refetch(),
    ticket,
    stage,
    isFinished: ticket !== null && TERMINAL_STATUSES.includes(ticket.status),
    kitchenUnavailable: ticketQuery.isError,
  };
}
