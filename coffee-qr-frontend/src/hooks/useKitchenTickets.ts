import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getProcessedEvents, updateTicketStatus } from '../api/kitchenApi';
import { queryKeys } from '../api/queryKeys';
import type { KitchenTicket, TicketStatus } from '../types/kitchen';
import { useKitchenTicketSource } from './sources/kitchenTicketSource';

export const KITCHEN_POLL_MS = 3000;

export type TicketsByStatus = Record<TicketStatus, KitchenTicket[]>;

/** Dữ liệu màn hình bếp: phiếu nhóm theo trạng thái + tình trạng kết nối */
export function useKitchenTickets() {
  const query = useKitchenTicketSource({ intervalMs: KITCHEN_POLL_MS });

  const grouped = useMemo<TicketsByStatus>(() => {
    const groups: TicketsByStatus = { NEW: [], CONFIRMED: [], PREPARING: [], READY: [], CANCELLED: [] };
    for (const ticket of query.data ?? []) groups[ticket.status].push(ticket);
    // Trong cột: phiếu cũ nhất (chờ lâu nhất) lên trước
    (Object.keys(groups) as TicketStatus[]).forEach((s) => groups[s].sort((a, b) => a.id - b.id));
    return groups;
  }, [query.data]);

  return {
    tickets: query.data,
    grouped,
    isLoading: query.isPending,
    /** Lần tải gần nhất thất bại (vẫn giữ dữ liệu cũ) */
    isDisconnected: query.isError,
    error: query.error,
    lastUpdatedAt: query.dataUpdatedAt,
    refetch: query.refetch,
    isFetching: query.isFetching,
  };
}

/** Đổi trạng thái phiếu, cập nhật lạc quan và hoàn tác khi lỗi */
export function useUpdateTicketStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: TicketStatus }) => updateTicketStatus(id, status),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: queryKeys.kitchenTickets });
      const previous = qc.getQueryData<KitchenTicket[]>(queryKeys.kitchenTickets);
      qc.setQueryData<KitchenTicket[]>(queryKeys.kitchenTickets, (old) =>
        old?.map((t) => (t.id === id ? { ...t, status } : t)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) qc.setQueryData(queryKeys.kitchenTickets, context.previous);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.kitchenTickets });
      void qc.invalidateQueries({ queryKey: queryKeys.orders });
    },
  });
}

export function useProcessedEvents() {
  return useQuery({ queryKey: queryKeys.kitchenEvents, queryFn: getProcessedEvents, refetchInterval: 10000 });
}
