import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { closeTableSession, createTable, getTable, getTables } from '../api/tableApi';
import { queryKeys } from '../api/queryKeys';
import type { CreateTableInput, DiningTable } from '../types/table';

export function useTables() {
  return useQuery({ queryKey: queryKeys.tables, queryFn: getTables });
}

/** GET /tables không trả active_session_id nên gọi GET /tables/{id} cho từng bàn */
export function useTableDetails(tables: DiningTable[] | undefined) {
  return useQueries({
    queries: (tables ?? []).map((t) => ({
      queryKey: queryKeys.table(t.id),
      queryFn: () => getTable(t.id),
    })),
  });
}

export function useCreateTable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTableInput) => createTable(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.tables }),
  });
}

export function useCloseSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => closeTableSession(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.tables }),
  });
}
