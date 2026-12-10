import { useMutation } from '@tanstack/react-query';
import { openTableSession } from '../api/tableApi';
import { isRecord, storageKeys } from '../utils/storage';
import { setLocalValue, useLocalValue } from './createLocalStore';

/** Lưu ở localStorage key coffee.session.<tableId> */
export interface StoredTableSession {
  tableId: number;
  tableCode: string;
  sessionId: number;
}

export function isStoredTableSession(v: unknown): v is StoredTableSession {
  return (
    isRecord(v) && typeof v.tableId === 'number' && typeof v.tableCode === 'string' && typeof v.sessionId === 'number'
  );
}

export function useTableSession(tableId: number) {
  const [session, , clearSession] = useLocalValue<StoredTableSession | null>(
    storageKeys.session(tableId),
    isStoredTableSession,
    null,
  );
  return { session, clearSession };
}

/** Quét QR: POST /tables/{id}/open-session trả sẵn mã bàn (code), không cần gọi thêm GET /tables/{id} */
export function useOpenTableSession() {
  return useMutation({
    mutationFn: async ({ tableId, qrSecret }: { tableId: number; qrSecret: string }) => {
      const { session, created } = await openTableSession(tableId, qrSecret);
      const stored: StoredTableSession = { tableId, tableCode: session.code, sessionId: session.id };
      setLocalValue(storageKeys.session(tableId), stored);
      return { stored, created };
    },
  });
}
