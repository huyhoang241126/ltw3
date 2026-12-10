import { useQuery } from '@tanstack/react-query';
import { getOrder, getOrders } from '../api/orderApi';
import { queryKeys } from '../api/queryKeys';

export function useOrders(options?: { refetchInterval?: number }) {
  return useQuery({
    queryKey: queryKeys.orders,
    queryFn: getOrders,
    refetchInterval: options?.refetchInterval,
  });
}

export function useOrder(id: number | null) {
  return useQuery({
    queryKey: queryKeys.order(id ?? 0),
    queryFn: () => getOrder(id ?? 0),
    enabled: id !== null && id > 0,
  });
}
