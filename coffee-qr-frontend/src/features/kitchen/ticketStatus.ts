import type { BadgeTone } from '../../components/ui/Badge';
import type { TicketStatus } from '../../types/kitchen';

export const TICKET_STATUS_META: Record<TicketStatus, { label: string; columnTitle: string; tone: BadgeTone }> = {
  NEW: { label: 'Mới', columnTitle: 'Mới', tone: 'blue' },
  CONFIRMED: { label: 'Đã xác nhận', columnTitle: 'Đã xác nhận', tone: 'coffee' },
  PREPARING: { label: 'Đang pha chế', columnTitle: 'Đang pha chế', tone: 'orange' },
  READY: { label: 'Sẵn sàng', columnTitle: 'Sẵn sàng', tone: 'green' },
  CANCELLED: { label: 'Đã hủy', columnTitle: 'Đã hủy', tone: 'red' },
};

/** Bước tiếp theo của bếp và nhãn nút tương ứng */
export const NEXT_STEP: Partial<Record<TicketStatus, { next: TicketStatus; action: string }>> = {
  NEW: { next: 'CONFIRMED', action: 'Xác nhận' },
  CONFIRMED: { next: 'PREPARING', action: 'Bắt đầu pha' },
  PREPARING: { next: 'READY', action: 'Hoàn thành' },
};

export const CANCELLABLE: readonly TicketStatus[] = ['NEW', 'CONFIRMED'];
export const TERMINAL_STATUSES: readonly TicketStatus[] = ['READY', 'CANCELLED'];
