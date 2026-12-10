import { AxiosError, isAxiosError } from 'axios';
import type { ApiError, ProblemDetail } from '../types/problem';

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Dữ liệu không hợp lệ',
  401: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
  403: 'Không có quyền truy cập',
  404: 'Không tìm thấy dữ liệu',
  409: 'Xung đột dữ liệu',
  429: 'Thao tác quá nhanh, vui lòng thử lại',
  500: 'Máy chủ gặp lỗi, vui lòng thử lại sau',
  502: 'Hệ thống đang bận, vui lòng thử lại sau',
  503: 'Hệ thống đang bận, vui lòng thử lại sau',
  504: 'Hệ thống đang bận, vui lòng thử lại sau',
};

export const NETWORK_ERROR_MESSAGE = 'Không kết nối được máy chủ';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/** Chuyển lỗi Axios (ProblemDetail RFC 7807) về ApiError thống nhất */
export function toApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  if (isAxiosError(error)) return fromAxiosError(error);
  return { status: -1, title: 'Lỗi', message: error instanceof Error ? error.message : 'Đã có lỗi xảy ra' };
}

function fromAxiosError(error: AxiosError): ApiError {
  const response = error.response;
  if (!response) {
    return { status: 0, title: 'Lỗi mạng', message: NETWORK_ERROR_MESSAGE };
  }
  const status = response.status;
  const data: unknown = response.data;
  let detail: string | undefined;
  let title: string | undefined;
  if (isRecord(data)) {
    const problem = data as ProblemDetail;
    detail = readString(problem.detail);
    title = readString(problem.title);
  }
  const fallback = DEFAULT_MESSAGES[status] ?? `Lỗi không xác định (HTTP ${status})`;
  return { status, title: title ?? `Lỗi ${status}`, message: detail ?? fallback };
}

export function isApiError(value: unknown): value is ApiError {
  return (
    isRecord(value) &&
    typeof value.status === 'number' &&
    typeof value.message === 'string' &&
    typeof value.title === 'string'
  );
}

export function errorMessage(error: unknown): string {
  return toApiError(error).message;
}

export function errorStatus(error: unknown): number {
  return toApiError(error).status;
}
