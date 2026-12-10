import { removeKey, storageKeys } from '../utils/storage';

/** Nơi lưu JWT (giai đoạn sau). Hiện chưa có auth-service nên thường rỗng. */
export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(storageKeys.authToken);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    window.localStorage.setItem(storageKeys.authToken, token);
  } catch {
    // bỏ qua
  }
}

export function clearAuthToken(): void {
  removeKey(storageKeys.authToken);
}

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();

/** AuthProvider đăng ký để chuyển về /login khi API trả 401 */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function emitUnauthorized(): void {
  unauthorizedListeners.forEach((listener) => listener());
}
