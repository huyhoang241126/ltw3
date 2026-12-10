import axios from 'axios';
import { toast } from 'sonner';
import { emitUnauthorized, getAuthToken } from '../auth/tokenStore';
import { env } from '../utils/env';
import { toApiError } from '../utils/problemDetail';

/** Mọi request đi qua API Gateway (dev: proxy Vite, Docker: proxy nginx) */
export const axiosClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 10000,
  headers: { Accept: 'application/json' },
});

// Giai đoạn JWT: tự gắn Authorization nếu đã có token
axiosClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

// Chuẩn hóa mọi lỗi về ApiError { status, title, message }
axiosClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error);
    if (env.authEnabled && apiError.status === 401) {
      emitUnauthorized();
    }
    if (apiError.status === 429) {
      toast.warning('Thao tác quá nhanh, vui lòng thử lại', { id: 'rate-limit' });
    }
    return Promise.reject(apiError);
  },
);
