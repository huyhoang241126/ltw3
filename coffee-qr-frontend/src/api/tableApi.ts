import { axiosClient } from './axiosClient';
import { mapCloseSession, mapTable, mapTableDetail, mapTableSession } from './mappers';
import type {
  CloseSessionResult,
  CloseSessionResultDto,
  CreateTableInput,
  DiningTable,
  DiningTableDetail,
  DiningTableDetailDto,
  DiningTableDto,
  OpenSessionResult,
  TableSessionDto,
} from '../types/table';

export async function getTables(): Promise<DiningTable[]> {
  const { data } = await axiosClient.get<DiningTableDto[]>('/tables');
  return data.map(mapTable);
}

export async function getTable(id: number): Promise<DiningTableDetail> {
  const { data } = await axiosClient.get<DiningTableDetailDto>(`/tables/${id}`);
  return mapTableDetail(data);
}

/** Bỏ trống qrSecret thì backend tự sinh "qr-xxxxxxxx" */
export async function createTable(input: CreateTableInput): Promise<DiningTable> {
  const { data } = await axiosClient.post<DiningTableDto>('/tables', {
    code: input.code,
    seats: input.seats,
    qr_secret: input.qrSecret?.trim() ? input.qrSecret.trim() : null,
  });
  return mapTable(data);
}

/** Body { qr_secret }: 201 phiên mới, 200 đã có phiên, 403 sai secret, 404 không có bàn */
export async function openTableSession(id: number, qrSecret: string): Promise<OpenSessionResult> {
  const response = await axiosClient.post<TableSessionDto>(`/tables/${id}/open-session`, {
    qr_secret: qrSecret,
  });
  return { session: mapTableSession(response.data), created: response.status === 201 };
}

export async function closeTableSession(id: number): Promise<CloseSessionResult> {
  const { data } = await axiosClient.post<CloseSessionResultDto>(`/tables/${id}/close-session`);
  return mapCloseSession(data);
}
