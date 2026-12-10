import { Check, Clock, Flame, PartyPopper, UtensilsCrossed, XCircle } from 'lucide-react';
import type { TrackingStage } from '../../hooks/useOrderTracking';
import { cn } from '../../utils/cn';

const STEPS: Array<{ key: Exclude<TrackingStage, 'CANCELLED'>; label: string; desc: string; icon: typeof Clock }> = [
  { key: 'PENDING_KITCHEN', label: 'Đang chuyển đơn tới bếp', desc: 'Đơn đã lưu, đang gửi sự kiện sang bếp', icon: Clock },
  { key: 'NEW', label: 'Đã nhận đơn', desc: 'Phiếu đã vào hàng đợi của bếp', icon: UtensilsCrossed },
  { key: 'CONFIRMED', label: 'Bếp đã xác nhận', desc: 'Nhân viên pha chế đã tiếp nhận phiếu', icon: Check },
  { key: 'PREPARING', label: 'Đang pha chế', desc: 'Món của bạn đang được thực hiện', icon: Flame },
  { key: 'READY', label: 'Món đã sẵn sàng', desc: 'Món đã hoàn thành, chuẩn bị phục vụ', icon: PartyPopper },
];

export function OrderStepper({ stage }: { stage: TrackingStage }) {
  if (stage === 'CANCELLED') {
    return (
      <div
        role="status"
        className="flex items-center gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
      >
        <XCircle className="size-8 shrink-0 text-red-600 dark:text-red-400" aria-hidden />
        <div>
          <p className="font-bold">Đơn đã bị hủy</p>
          <p className="text-sm">Bếp đã hủy phiếu này. Vui lòng liên hệ nhân viên nếu cần hỗ trợ.</p>
        </div>
      </div>
    );
  }

  const activeIndex = STEPS.findIndex((s) => s.key === stage);

  return (
    <ol aria-label="Tiến trình chế biến" className="space-y-3">
      {STEPS.map((step, index) => {
        const done = index < activeIndex || stage === 'READY';
        const current = index === activeIndex && stage !== 'READY';
        const Icon = step.icon;
        return (
          <li key={step.key} className="flex items-start gap-3">
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                done && 'bg-green-600 text-white',
                current && 'bg-orange-500 text-white ring-4 ring-orange-200 dark:ring-orange-900',
                !done && !current && 'bg-stone-200 text-stone-500 dark:bg-stone-800 dark:text-stone-400',
              )}
              aria-hidden
            >
              {done ? <Check className="size-5" /> : <Icon className="size-4" />}
            </span>
            <div className="pt-0.5">
              <p className={cn('font-semibold', !done && !current && 'text-stone-400 dark:text-stone-500')}>
                {step.label}
                {current && <span className="ml-2 text-xs font-semibold text-orange-600 dark:text-orange-400">(Hiện tại)</span>}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">{step.desc}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
