import { useQuery } from '@tanstack/react-query';
import { getKitchenTickets } from '../../api/kitchenApi';
import { queryKeys } from '../../api/queryKeys';
import type { KitchenTicket } from '../../types/kitchen';

/**
 * NGUỒN DỮ LIỆU phiếu bếp, tách riêng khỏi UI.
 * Hiện tại: polling GET /kitchen/tickets.
 * Giai đoạn SSE: thay phần thân hook này bằng EventSource (ví dụ /kitchen/stream)
 * rồi ghi vào cache bằng queryClient.setQueryData(queryKeys.kitchenTickets, ...);
 * useKitchenTickets và useOrderTracking giữ nguyên giao diện trả về.
 */
export interface TicketSourceOptions {
  /** ms giữa hai lần tải; false để dừng */
  intervalMs: number | false | ((tickets: KitchenTicket[] | undefined) => number | false);
  enabled?: boolean;
  retry?: number;
}

export function useKitchenTicketSource({ intervalMs, enabled = true, retry = 0 }: TicketSourceOptions) {
  return useQuery({
    queryKey: queryKeys.kitchenTickets,
    queryFn: getKitchenTickets,
    enabled,
    retry,
    refetchInterval: typeof intervalMs === 'function' ? (query) => intervalMs(query.state.data) : intervalMs,
    // Tạm dừng polling khi tab bị ẩn
    refetchIntervalInBackground: false,
  });
}
