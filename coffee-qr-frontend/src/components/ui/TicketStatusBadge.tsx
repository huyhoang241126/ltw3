import type { TicketStatus } from '../../types/kitchen';
import { TICKET_STATUS_META } from '../../features/kitchen/ticketStatus';
import { Badge } from './Badge';

export function TicketStatusBadge({ status }: { status: TicketStatus | null }) {
  if (!status) return <Badge tone="neutral">Chưa có phiếu bếp</Badge>;
  const meta = TICKET_STATUS_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
