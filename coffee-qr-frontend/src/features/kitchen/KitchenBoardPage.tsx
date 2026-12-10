import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Clock as ClockIcon, RotateCw, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useLocalValue } from '../../hooks/createLocalStore';
import { useKitchenTickets, useUpdateTicketStatus } from '../../hooks/useKitchenTickets';
import { useNow } from '../../hooks/useNow';
import type { KitchenTicket, TicketStatus } from '../../types/kitchen';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { cn } from '../../utils/cn';
import { errorMessage, errorStatus } from '../../utils/problemDetail';
import { storageKeys } from '../../utils/storage';
import { playNewTicketBeep } from './kitchenSound';
import { TicketCard } from './TicketCard';
import { TICKET_STATUS_META } from './ticketStatus';

const KANBAN_COLUMNS: readonly TicketStatus[] = ['NEW', 'CONFIRMED', 'PREPARING', 'READY'];
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

export function KitchenBoardPage() {
  const kitchen = useKitchenTickets();
  const updateStatus = useUpdateTicketStatus();
  // Cập nhật mỗi 10 giây cho thời gian chờ trên thẻ, và 1 giây cho đồng hồ thanh tiêu đề
  const waitTick = useNow(10000);
  const clockNow = useNow(1000);

  const [soundOn, setSoundOn] = useLocalValue<boolean>(storageKeys.kitchenSound, isBool, false);
  const [showCancelled, setShowCancelled] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<KitchenTicket | null>(null);
  const [flashingIds, setFlashingIds] = useState<ReadonlySet<number>>(() => new Set());
  const seenIdsRef = useRef<Set<number> | null>(null);

  // Phát hiện phiếu mới (id chưa từng xuất hiện kể từ lần tải đầu tiên)
  useEffect(() => {
    if (!kitchen.tickets) return;
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(kitchen.tickets.map((t) => t.id));
      return;
    }
    const newlyArrived: number[] = [];
    for (const t of kitchen.tickets) {
      if (!seenIdsRef.current.has(t.id)) {
        seenIdsRef.current.add(t.id);
        if (t.status === 'NEW') newlyArrived.push(t.id);
      }
    }
    if (newlyArrived.length === 0) return;
    if (soundOn) playNewTicketBeep();
    setFlashingIds((prev) => {
      const next = new Set(prev);
      newlyArrived.forEach((id) => next.add(id));
      return next;
    });
    const timer = window.setTimeout(() => {
      setFlashingIds((prev) => {
        const next = new Set(prev);
        newlyArrived.forEach((id) => next.delete(id));
        return next;
      });
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [kitchen.tickets, soundOn]);

  const handleChangeStatus = (ticket: KitchenTicket, next: TicketStatus) => {
    updateStatus.mutate(
      { id: ticket.id, status: next },
      {
        onSuccess: () => {
          toast.success(`Phiếu #${ticket.id} → ${TICKET_STATUS_META[next].label}`);
        },
        onError: (err) => {
          if (errorStatus(err) === 400) {
            toast.error('Chuyển trạng thái không hợp lệ');
          } else {
            toast.error(errorMessage(err));
          }
        },
      },
    );
  };

  const clockText = new Date(clockNow).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Lần tải đầu tiên bị lỗi và chưa có dữ liệu cũ
  if (kitchen.isDisconnected && !kitchen.tickets) {
    return (
      <ErrorState
        error={kitchen.error}
        title="Mất kết nối dịch vụ bếp"
        onRetry={() => void kitchen.refetch()}
        retrying={kitchen.isFetching}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Thanh tiêu đề: đồng hồ, số phiếu từng cột, âm báo, đèn kết nối */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm dark:bg-stone-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 font-mono text-base font-bold dark:bg-stone-800">
            <ClockIcon className="size-4 text-coffee-500" aria-hidden />
            {clockText}
          </span>
          {KANBAN_COLUMNS.map((status) => {
            const meta = TICKET_STATUS_META[status];
            return (
              <Badge key={status} tone={meta.tone} className="px-3 py-1 text-sm">
                {meta.columnTitle}: {kitchen.grouped[status].length}
              </Badge>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              if (next) playNewTicketBeep();
            }}
            icon={soundOn ? <Volume2 className="size-4 text-green-500" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
          >
            {soundOn ? 'Âm báo: Bật' : 'Âm báo: Tắt'}
          </Button>

          <div
            role="status"
            className={cn(
              'inline-flex min-h-9 items-center gap-2 rounded-xl px-3 text-sm font-bold',
              kitchen.isDisconnected
                ? 'bg-red-600 text-white'
                : 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200',
            )}
          >
            {kitchen.isDisconnected ? (
              <>
                <WifiOff className="size-4" aria-hidden />
                <span>Mất kết nối bếp</span>
                <button
                  type="button"
                  onClick={() => void kitchen.refetch()}
                  className="ml-1 inline-flex items-center gap-1 rounded-lg bg-white/20 px-2 py-0.5 text-xs hover:bg-white/30"
                >
                  <RotateCw className="size-3" aria-hidden /> Thử lại
                </button>
              </>
            ) : (
              <>
                <span className="size-2.5 rounded-full bg-green-500" aria-hidden />
                <Wifi className="size-4" aria-hidden />
                <span>Đã kết nối (3s)</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Kanban 4 cột */}
      {kitchen.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map((s) => (
            <SkeletonList key={s} count={3} className="h-40" />
          ))}
        </div>
      ) : (kitchen.tickets?.length ?? 0) === 0 ? (
        <EmptyState
          title="Chưa có phiếu bếp nào"
          description="Khi khách đặt món, sự kiện order.created từ RabbitMQ sẽ tự động tạo phiếu mới tại đây."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map((status) => {
            const meta = TICKET_STATUS_META[status];
            const list = kitchen.grouped[status];
            return (
              <section
                key={status}
                aria-labelledby={`col-${status}`}
                className="flex min-h-[26rem] flex-col rounded-2xl bg-stone-200/70 p-3 dark:bg-stone-900/70"
              >
                <header className="mb-3 flex items-center justify-between px-1">
                  <h2 id={`col-${status}`} className="text-lg font-extrabold">
                    {meta.columnTitle}
                  </h2>
                  <Badge tone={meta.tone} className="text-sm">
                    {list.length} phiếu
                  </Badge>
                </header>
                <div className="flex-1 space-y-3">
                  {list.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-stone-300 py-8 text-center text-sm text-stone-500 dark:border-stone-800">
                      Không có phiếu
                    </p>
                  ) : (
                    list.map((ticket) => (
                      <TicketCard
                        key={ticket.id}
                        ticket={ticket}
                        now={waitTick}
                        isNewFlash={flashingIds.has(ticket.id)}
                        busy={updateStatus.isPending && updateStatus.variables?.id === ticket.id}
                        onChangeStatus={handleChangeStatus}
                        onRequestCancel={setCancelTarget}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Mục thu gọn cho phiếu đã hủy */}
      {kitchen.grouped.CANCELLED.length > 0 && (
        <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-stone-900">
          <button
            type="button"
            onClick={() => setShowCancelled((v) => !v)}
            aria-expanded={showCancelled}
            className="flex min-h-11 w-full items-center justify-between text-left font-bold"
          >
            <span className="flex items-center gap-2">
              {showCancelled ? <ChevronDown className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
              Phiếu đã hủy
              <Badge tone="red">{kitchen.grouped.CANCELLED.length}</Badge>
            </span>
            <span className="text-sm font-normal text-stone-500">{showCancelled ? 'Thu gọn' : 'Mở xem'}</span>
          </button>
          {showCancelled && (
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {kitchen.grouped.CANCELLED.map((ticket) => (
                <TicketCard
                  key={ticket.id}
                  ticket={ticket}
                  now={waitTick}
                  isNewFlash={false}
                  busy={false}
                  onChangeStatus={handleChangeStatus}
                  onRequestCancel={setCancelTarget}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Hủy phiếu bếp?"
        message={
          cancelTarget
            ? `Bạn có chắc muốn hủy phiếu #${cancelTarget.id} (đơn #${cancelTarget.orderId}) không? Thao tác này sẽ báo cho khách rằng đơn đã bị hủy.`
            : ''
        }
        confirmText="Hủy phiếu"
        cancelText="Giữ lại"
        loading={updateStatus.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (!cancelTarget) return;
          const target = cancelTarget;
          setCancelTarget(null);
          handleChangeStatus(target, 'CANCELLED');
        }}
      />
    </div>
  );
}
