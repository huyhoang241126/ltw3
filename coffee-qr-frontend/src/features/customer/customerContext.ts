import { useOutletContext } from 'react-router-dom';
import type { StoredTableSession } from '../../hooks/useTableSession';
import type { User } from '../../types/user';

export interface CustomerOutletContext {
  tableId: number;
  session: StoredTableSession;
  user: User;
}

export function useCustomerContext(): CustomerOutletContext {
  return useOutletContext<CustomerOutletContext>();
}
