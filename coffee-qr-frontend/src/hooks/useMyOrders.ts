import { useCallback } from 'react';
import { storageKeys } from '../utils/storage';
import { useLocalValue } from './createLocalStore';

export interface MyOrderRef {
  orderId: number;
  sessionId: number;
}

const isRefs = (v: unknown): v is MyOrderRef[] =>
  Array.isArray(v) &&
  v.every(
    (r) =>
      typeof r === 'object' &&
      r !== null &&
      typeof (r as MyOrderRef).orderId === 'number' &&
      typeof (r as MyOrderRef).sessionId === 'number',
  );
const EMPTY: MyOrderRef[] = [];

/** Danh sách "Đơn của tôi" lưu theo bàn, lọc theo phiên hiện tại */
export function useMyOrders(tableId: number, sessionId: number | null) {
  const [refs, setRefs] = useLocalValue<MyOrderRef[]>(storageKeys.myOrders(tableId), isRefs, EMPTY);
  const addOrder = useCallback(
    (orderId: number, sid: number) =>
      setRefs((prev) => (prev.some((r) => r.orderId === orderId) ? prev : [{ orderId, sessionId: sid }, ...prev])),
    [setRefs],
  );
  const orderIds = refs.filter((r) => sessionId === null || r.sessionId === sessionId).map((r) => r.orderId);
  return { orderIds, addOrder };
}
