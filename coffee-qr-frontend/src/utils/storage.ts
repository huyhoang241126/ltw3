/** Đọc/ghi localStorage an toàn (bỏ qua lỗi chế độ ẩn danh, JSON hỏng) */
export function readJson<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // bỏ qua khi hết dung lượng / bị chặn
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // bỏ qua
  }
}

export const storageKeys = {
  session: (tableId: number) => `coffee.session.${tableId}`,
  cart: (tableId: number) => `coffee.cart.${tableId}`,
  myOrders: (tableId: number) => `coffee.orders.${tableId}`,
  userId: 'coffee.userId',
  theme: 'coffee.theme',
  authToken: 'coffee.auth.token',
  authUser: 'coffee.auth.user',
  kitchenSound: 'coffee.kitchen.sound',
} as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
