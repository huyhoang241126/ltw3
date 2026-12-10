import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useCreateUser, useUsers } from '../../hooks/useUsers';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { TextField } from '../../components/ui/Field';
import { SkeletonList } from '../../components/ui/Skeleton';
import { errorMessage } from '../../utils/problemDetail';

const userSchema = z.object({
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ tên (ít nhất 2 ký tự)').max(100, 'Tối đa 100 ký tự'),
  email: z.string().trim().email('Email không đúng định dạng').max(120, 'Tối đa 120 ký tự'),
  phone: z
    .string()
    .trim()
    .max(20, 'Tối đa 20 ký tự')
    .regex(/^[0-9+ ]*$/, 'Số điện thoại chỉ gồm chữ số')
    .optional(),
});

type UserFormValues = z.infer<typeof userSchema>;

export function UsersManagePage() {
  const users = useUsers();
  const createUser = useCreateUser();

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: { fullName: '', email: '', phone: '' },
  });

  const onSubmit = form.handleSubmit((values) => {
    createUser.mutate(
      { fullName: values.fullName, email: values.email, phone: values.phone || undefined },
      {
        onSuccess: (created) => {
          toast.success(`Đã tạo người dùng "${created.fullName}" (#${created.id})`);
          form.reset();
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
        <h1 className="text-xl font-extrabold">Tạo người dùng</h1>
        <p className="mb-4 text-xs text-stone-500 dark:text-stone-400">
          Gọi <code>POST /users</code> tới <code>user-service</code> (email là bắt buộc và duy nhất).
        </p>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <TextField
            label="Họ và tên"
            required
            placeholder="Ví dụ: Nguyễn Văn An"
            error={form.formState.errors.fullName?.message}
            {...form.register('fullName')}
          />
          <TextField
            label="Email"
            type="email"
            required
            placeholder="an.nguyen@coffeeqr.vn"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <TextField
            label="Số điện thoại (tùy chọn)"
            type="tel"
            inputMode="tel"
            placeholder="0901234567"
            error={form.formState.errors.phone?.message}
            {...form.register('phone')}
          />
          <Button type="submit" fullWidth loading={createUser.isPending} icon={<UserPlus className="size-4" aria-hidden />}>
            Tạo người dùng
          </Button>
        </form>
      </section>

      <section className="space-y-3 lg:col-span-2">
        <h2 className="text-xl font-extrabold">Danh sách người dùng</h2>
        {users.isPending ? (
          <SkeletonList count={4} className="h-14" />
        ) : users.isError ? (
          <ErrorState error={users.error} onRetry={() => void users.refetch()} retrying={users.isFetching} />
        ) : (users.data?.length ?? 0) === 0 ? (
          <EmptyState icon={<Users className="size-10" aria-hidden />} title="Chưa có người dùng nào" />
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-stone-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Họ và tên</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Điện thoại</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {users.data?.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">#{u.id}</td>
                    <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                    <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{u.email}</td>
                    <td className="px-4 py-3">{u.phone ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.active ? 'green' : 'red'}>{u.active ? 'Hoạt động' : 'Đã khóa'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
