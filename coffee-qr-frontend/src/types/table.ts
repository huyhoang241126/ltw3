export type TableStatus = 'EMPTY' | 'SERVING';

export interface DiningTableDto {
  id: number;
  code: string;
  seats: number;
  status: string;
  qr_secret: string;
}

/** GET /tables/{id}: active_session_id = 0 khi bàn không có phiên */
export interface DiningTableDetailDto extends DiningTableDto {
  active_session_id: number;
}

export interface TableSessionDto {
  id: number;
  table_id: number;
  code: string;
  status: string;
  opened_at: string;
  closed_at: string | null;
}

export interface CloseSessionResultDto {
  message: string;
  table_id: number;
  table_code: string;
}

export interface DiningTable {
  id: number;
  code: string;
  seats: number;
  status: TableStatus;
  qrSecret: string;
}

export interface DiningTableDetail extends DiningTable {
  activeSessionId: number | null;
}

export interface TableSession {
  id: number;
  tableId: number;
  code: string;
  status: 'ACTIVE' | 'CLOSED';
  openedAt: string;
  closedAt: string | null;
}

export interface OpenSessionResult {
  session: TableSession;
  /** true khi backend trả 201 (phiên mới), false khi 200 (đã có phiên) */
  created: boolean;
}

export interface CloseSessionResult {
  message: string;
  tableId: number;
  tableCode: string;
}

export interface CreateTableInput {
  code: string;
  seats?: number;
  qrSecret?: string;
}
