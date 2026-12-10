import { useMemo, useState } from 'react';
import { Database, RotateCw, Search } from 'lucide-react';
import { useProcessedEvents } from '../../hooks/useKitchenTickets';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime, normalizeText } from '../../utils/format';

/** /kitchen/events: hiển thị bảng processed_events phục vụ demo Idempotency */
export function ProcessedEventsPage() {
  const eventsQuery = useProcessedEvents();
  const [keyword, setKeyword] = useState('');

  const rows = useMemo(() => {
    const q = normalizeText(keyword);
    const sorted = [...(eventsQuery.data ?? [])].sort((a, b) => b.processedAt.localeCompare(a.processedAt));
    if (!q) return sorted;
    return sorted.filter(
      (e) => normalizeText(e.eventId).includes(q) || normalizeText(e.eventType).includes(q),
    );
  }, [eventsQuery.data, keyword]);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm dark:bg-stone-900">
        <div>
          <h1 className="text-xl font-extrabold">Bảng processed_events (Chống xử lý trùng lặp)</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Mỗi <code>event_id</code> từ RabbitMQ được lưu làm khóa chính; nếu cùng sự kiện đến lần hai,{' '}
            <code>kitchen-service</code> sẽ bỏ qua để không tạo trùng phiếu bếp.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void eventsQuery.refetch()}
          loading={eventsQuery.isFetching}
          icon={<RotateCw className="size-4" aria-hidden />}
        >
          Làm mới
        </Button>
      </header>

      <label className="relative block">
        <span className="sr-only">Tìm theo event_id hoặc event_type</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          type="search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm theo mã sự kiện (event_id) hoặc loại sự kiện..."
          className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-10 pr-3 text-sm focus:border-coffee-600 focus:outline-none focus:ring-2 focus:ring-coffee-600/30 dark:border-stone-700 dark:bg-stone-900"
        />
      </label>

      {eventsQuery.isPending ? (
        <SkeletonList count={5} className="h-12" />
      ) : eventsQuery.isError ? (
        <ErrorState error={eventsQuery.error} onRetry={() => void eventsQuery.refetch()} retrying={eventsQuery.isFetching} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Database className="size-10" aria-hidden />}
          title="Chưa có sự kiện nào được ghi nhận"
          description="Khi có đơn hàng mới phát qua RabbitMQ, eventId sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-stone-900">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800 dark:text-stone-400">
                <th className="px-4 py-3">Mã sự kiện (event_id)</th>
                <th className="px-4 py-3">Loại sự kiện (event_type)</th>
                <th className="px-4 py-3">Thời điểm xử lý (processed_at)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {rows.map((ev) => (
                <tr key={ev.eventId} className="hover:bg-stone-50 dark:hover:bg-stone-800/50">
                  <td className="px-4 py-3 font-mono text-xs">{ev.eventId}</td>
                  <td className="px-4 py-3">
                    <Badge tone="green">{ev.eventType}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(ev.processedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
