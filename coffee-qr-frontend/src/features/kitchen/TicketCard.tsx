import { ArrowRight, Clock, User as UserIcon, XCircle } from 'lucide-react';
import type { KitchenTicket, TicketStatus } from '../../types/kitchen';
import { Button } from '../../components/ui/Button';
import { cn } from '../../utils/cn';
import { formatTime, formatWaiting, minutesSince } from '../../utils/format';
import { CANCELLABLE, NEXT_STEP, TERMINAL_STATUSES } from './ticketStatus';

interface TicketCardProps {
  ticket: KitchenTicket;
  now: number;
  isNewFlash: boolean;
  busy: boolean;
  onChangeStatus: (ticket: KitchenTicket, next: TicketStatus) => void;
  onRequestCancel: (ticket: KitchenTicket) => void;
}

export function TicketCard({ ticket, now, isNewFlash, busy, onChangeStatus, onRequestCancel }: TicketCardProps) {
  const waitMin = minutesSince(ticket.createdAt, now);
  const active = !TERMINAL_STATUSES.includes(ticket.status);
  const waitLevel = !active ? 'normal' : waitMin > 10 ? 'danger' : waitMin > 5 ? 'warn' : 'normal';
  const step = NEXT_STEP[ticket.status];
  const canCancel = CANCELLABLE.includes(ticket.status);

  return (
    <article
      className={cn(
        'flex flex-col gap-3 rounded-2xl border-2 bg-white p-4 shadow-sm dark:bg-stone-900',
        waitLevel === 'danger' && 'border-red-500',
        waitLevel === 'warn' && 'border-yellow-400',
        waitLevel === 'normal' && 'border-stone-200 dark:border-stone-800',
        isNewFlash && 'animate-flash-new',
      )}
      aria-label={`Phiếu #${ticket.id} cho đơn #${ticket.orderId}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-extrabold">Phiếu #{ticket.id}</span>
            <span className="rounded-lg bg-stone-200 px-2 py-0.5 text-xs font-bold text-stone-800 dark:bg-stone-800 dark:text-stone-200">
              Đơn #{ticket.orderId}
            </span>
          </div>
          <p className="mt-0.5 text-base font-bold text-coffee-700 dark:text-coffee-300">
            {ticket.tableCode ? `Bàn ${ticket.tableCode}` : 'Chưa rõ bàn'}
          </p>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold',
            waitLevel === 'danger' && 'bg-red-600 text-white',
            waitLevel === 'warn' && 'bg-yellow-400 text-stone-950',
            waitLevel === 'normal' && 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200',
          )}
          title={`Tạo lúc ${formatTime(ticket.createdAt)}`}
        >
          <Clock className="size-3.5" aria-hidden />
          {formatWaiting(waitMin)}
        </span>
      </div>

      <p className="flex items-center gap-1.5 text-sm text-stone-600 dark:text-stone-300">
        <UserIcon className="size-4 shrink-0" aria-hidden />
        <span className="truncate font-medium">{ticket.customerName ?? 'Khách lẻ'}</span>
        <span className="ml-auto text-xs text-stone-400">{formatTime(ticket.createdAt)}</span>
      </p>

      <ul className="space-y-2 border-y border-stone-200 py-2.5 dark:border-stone-800">
        {ticket.items.map((item) => (
          <li key={item.id} className="space-y-1">
            <p className="text-base font-bold leading-snug">
              {item.quantity} × {item.productName}
            </p>
            {item.note && (
              <p className="rounded-lg bg-yellow-300 px-2.5 py-1 text-sm font-bold text-stone-950">
                Ghi chú: {item.note}
              </p>
            )}
          </li>
        ))}
      </ul>

      {(step || canCancel) && (
        <div className="flex gap-2">
          {step && (
            <Button
              size="md"
              variant={step.next === 'READY' ? 'success' : step.next === 'PREPARING' ? 'warning' : 'primary'}
              className="flex-1 text-base"
              disabled={busy}
              onClick={() => onChangeStatus(ticket, step.next)}
              icon={<ArrowRight className="size-4" aria-hidden />}
            >
              {step.action}
            </Button>
          )}
          {canCancel && (
            <Button
              size="md"
              variant="secondary"
              disabled={busy}
              onClick={() => onRequestCancel(ticket)}
              icon={<XCircle className="size-4 text-red-500" aria-hidden />}
              aria-label={`Hủy phiếu #${ticket.id}`}
            >
              Hủy
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
