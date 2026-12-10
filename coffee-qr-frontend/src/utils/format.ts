const currencyFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

/** 25000 → "25.000 ₫" */
export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

/**
 * Backend trả LocalDateTime không múi giờ ("2026-12-02T09:30:00.123456").
 * Hiểu là giờ địa phương: tách thủ công, KHÔNG dùng Date.parse để tránh bị coi là UTC.
 */
export function parseLocalDateTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d+))?/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi, s = '0', frac = '0'] = match;
  const ms = Number(frac.padEnd(3, '0').slice(0, 3));
  return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s), ms);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "HH:mm dd/MM/yyyy" */
export function formatDateTime(value: string | null | undefined): string {
  const date = parseLocalDateTime(value);
  if (!date) return '—';
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(
    date.getMonth() + 1,
  )}/${date.getFullYear()}`;
}

/** "HH:mm" */
export function formatTime(value: string | null | undefined): string {
  const date = parseLocalDateTime(value);
  return date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : '—';
}

/** Số phút đã trôi qua kể từ thời điểm (không âm) */
export function minutesSince(value: string | null | undefined, now: number = Date.now()): number {
  const date = parseLocalDateTime(value);
  if (!date) return 0;
  return Math.max(0, Math.floor((now - date.getTime()) / 60000));
}

export function formatWaiting(minutes: number): string {
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút`;
  const h = Math.floor(minutes / 60);
  return `${h} giờ ${minutes % 60} phút`;
}

/** So sánh không phân biệt hoa thường và dấu tiếng Việt */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}
