import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { DoorClosed, Eye, EyeOff, Plus, QrCode, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useCloseSession, useCreateTable, useTableDetails, useTables } from '../../hooks/useTables';
import type { DiningTable } from '../../types/table';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { TextField } from '../../components/ui/Field';
import { SkeletonList } from '../../components/ui/Skeleton';
import { errorMessage } from '../../utils/problemDetail';
import { TableQrModal } from './TableQrModal';

const createTableSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập mã bàn (ví dụ B04)')
    .max(20, 'Tối đa 20 ký tự')
    .regex(/^[A-Za-z0-9_-]+$/, 'Mã bàn chỉ gồm chữ, số, dấu gạch'),
  seats: z.coerce
    .number({ invalid_type_error: 'Số ghế phải là số' })
    .int('Phải là số nguyên')
    .min(1, 'Tối thiểu 1 ghế')
    .max(30, 'Tối đa 30 ghế'),
  qrSecret: z.string().trim().max(64, 'Tối đa 64 ký tự').optional(),
});

type CreateTableValues = z.infer<typeof createTableSchema>;

export function TablesManagePage() {
  const tables = useTables();
  const detailQueries = useTableDetails(tables.data);
  const createTable = useCreateTable();
  const closeSession = useCloseSession();

  const [revealedIds, setRevealedIds] = useState<ReadonlySet<number>>(() => new Set());
  const [qrTarget, setQrTarget] = useState<DiningTable | null>(null);
  const [closeTarget, setCloseTarget] = useState<DiningTable | null>(null);

  const form = useForm<CreateTableValues>({
    resolver: zodResolver(createTableSchema),
    defaultValues: { code: '', seats: 4, qrSecret: '' },
  });

  const toggleReveal = (id: number) =>
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onCreate = form.handleSubmit((values) => {
    createTable.mutate(
      { code: values.code.toUpperCase(), seats: values.seats, qrSecret: values.qrSecret || undefined },
      {
        onSuccess: (created) => {
          toast.success(`Đã tạo bàn ${created.code}`);
          form.reset({ code: '', seats: 4, qrSecret: '' });
          setQrTarget(created);
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Quản lý bàn &amp; mã QR</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Tạo bàn, in mã QR cho khách quét và đóng phiên khi khách rời bàn
        </p>
      </div>

      <section className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
        <h2 className="mb-3 font-bold">Thêm bàn mới</h2>
        <form onSubmit={onCreate} className="grid items-start gap-4 sm:grid-cols-4" noValidate>
          <TextField
            label="Mã bàn"
            required
            placeholder="Ví dụ: B04"
            error={form.formState.errors.code?.message}
            {...form.register('code')}
          />
          <TextField
            label="Số ghế"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            required
            error={form.formState.errors.seats?.message}
            {...form.register('seats')}
          />
          <TextField
            label="Mã bí mật QR (tùy chọn)"
            placeholder="Để trống để hệ thống tự sinh"
            error={form.formState.errors.qrSecret?.message}
            {...form.register('qrSecret')}
          />
          <div className="sm:pt-6">
            <Button type="submit" fullWidth loading={createTable.isPending} icon={<Plus className="size-4" aria-hidden />}>
              Tạo bàn
            </Button>
          </div>
        </form>
      </section>

      {tables.isPending ? (
        <SkeletonList count={3} className="h-40" />
      ) : tables.isError ? (
        <ErrorState error={tables.error} onRetry={() => void tables.refetch()} retrying={tables.isFetching} />
      ) : (tables.data?.length ?? 0) === 0 ? (
        <EmptyState icon={<QrCode className="size-10" aria-hidden />} title="Chưa có bàn nào" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.data?.map((table, idx) => {
            const detail = detailQueries[idx]?.data;
            const activeSessionId = detail?.activeSessionId ?? null;
            const revealed = revealedIds.has(table.id);
            const serving = table.status === 'SERVING';

            return (
              <article
                key={table.id}
                className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-coffee-100 dark:bg-stone-900 dark:ring-stone-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-extrabold">Bàn {table.code}</h3>
                    <p className="flex items-center gap-1 text-xs text-stone-500">
                      <Users className="size-3.5" aria-hidden /> {table.seats} ghế · ID #{table.id}
                    </p>
                  </div>
                  <Badge tone={serving ? 'green' : 'neutral'}>{serving ? 'Đang phục vụ (SERVING)' : 'Trống (EMPTY)'}</Badge>
                </div>

                <dl className="space-y-2 rounded-xl bg-stone-50 p-3 text-xs dark:bg-stone-800/60">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-stone-500">Phiên đang mở (active_session_id)</dt>
                    <dd className="font-mono font-bold">
                      {detailQueries[idx]?.isPending ? '...' : activeSessionId ? `#${activeSessionId}` : 'Không có'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-stone-500">qr_secret</dt>
                    <dd className="flex items-center gap-1.5 font-mono">
                      <span>{revealed ? table.qrSecret : '••••••••••••'}</span>
                      <button
                        type="button"
                        onClick={() => toggleReveal(table.id)}
                        className="inline-flex size-7 items-center justify-center rounded-lg hover:bg-stone-200 dark:hover:bg-stone-700"
                        aria-label={revealed ? `Ẩn qr_secret của bàn ${table.code}` : `Hiện qr_secret của bàn ${table.code}`}
                      >
                        {revealed ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
                      </button>
                    </dd>
                  </div>
                </dl>

                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="primary"
                    className="flex-1"
                    onClick={() => setQrTarget(table)}
                    icon={<QrCode className="size-4" aria-hidden />}
                  >
                    Mã QR
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!serving}
                    onClick={() => setCloseTarget(table)}
                    icon={<DoorClosed className="size-4" aria-hidden />}
                  >
                    Đóng phiên
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TableQrModal table={qrTarget} onClose={() => setQrTarget(null)} />

      <ConfirmDialog
        open={closeTarget !== null}
        title="Đóng phiên bàn?"
        message={
          closeTarget
            ? `Đóng phiên hiện tại của bàn ${closeTarget.code} và chuyển trạng thái bàn về Trống (EMPTY)?`
            : ''
        }
        confirmText="Đóng phiên"
        tone="primary"
        loading={closeSession.isPending}
        onCancel={() => setCloseTarget(null)}
        onConfirm={() => {
          if (!closeTarget) return;
          const target = closeTarget;
          closeSession.mutate(target.id, {
            onSuccess: (res) => {
              toast.success(res.message);
              setCloseTarget(null);
            },
            onError: (err) => toast.error(errorMessage(err)),
          });
        }}
      />
    </div>
  );
}
