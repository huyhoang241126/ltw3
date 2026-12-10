import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FolderTree, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useCategories, useCreateCategory } from '../../hooks/useProducts';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { TextField } from '../../components/ui/Field';
import { SkeletonList } from '../../components/ui/Skeleton';
import { errorMessage } from '../../utils/problemDetail';

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên danh mục').max(100, 'Tối đa 100 ký tự'),
  sortOrder: z.coerce.number({ invalid_type_error: 'Thứ tự phải là số' }).int('Phải là số nguyên').min(0, 'Không nhỏ hơn 0'),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

/** Backend chỉ có GET /categories và POST /categories (chưa có sửa/xóa) */
export function CategoriesManagePage() {
  const categories = useCategories();
  const createCategory = useCreateCategory();

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', sortOrder: (categories.data?.length ?? 3) + 1 },
  });

  const onSubmit = form.handleSubmit((values) => {
    createCategory.mutate(
      { name: values.name, sortOrder: values.sortOrder, active: true },
      {
        onSuccess: (created) => {
          toast.success(`Đã tạo danh mục "${created.name}"`);
          form.reset({ name: '', sortOrder: (categories.data?.length ?? 0) + 2 });
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
        <h1 className="text-xl font-extrabold">Tạo danh mục mới</h1>
        <p className="mb-4 text-xs text-stone-500 dark:text-stone-400">
          Dịch vụ <code>menu-service</code> hiện hỗ trợ xem và thêm mới danh mục.
        </p>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <TextField
            label="Tên danh mục"
            required
            placeholder="Ví dụ: Nước ép tươi"
            error={form.formState.errors.name?.message}
            {...form.register('name')}
          />
          <TextField
            label="Thứ tự hiển thị"
            type="number"
            inputMode="numeric"
            min={0}
            error={form.formState.errors.sortOrder?.message}
            {...form.register('sortOrder')}
          />
          <Button type="submit" fullWidth loading={createCategory.isPending} icon={<Plus className="size-4" aria-hidden />}>
            Tạo danh mục
          </Button>
        </form>
      </section>

      <section className="space-y-3 lg:col-span-2">
        <h2 className="text-xl font-extrabold">Danh sách danh mục</h2>
        {categories.isPending ? (
          <SkeletonList count={3} className="h-14" />
        ) : categories.isError ? (
          <ErrorState error={categories.error} onRetry={() => void categories.refetch()} retrying={categories.isFetching} />
        ) : (categories.data?.length ?? 0) === 0 ? (
          <EmptyState icon={<FolderTree className="size-10" aria-hidden />} title="Chưa có danh mục nào" />
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-stone-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Tên danh mục</th>
                  <th className="px-4 py-3">Thứ tự</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {categories.data?.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">#{c.id}</td>
                    <td className="px-4 py-3 font-semibold">{c.name}</td>
                    <td className="px-4 py-3">{c.sortOrder}</td>
                    <td className="px-4 py-3">
                      <Badge tone={c.active ? 'green' : 'neutral'}>{c.active ? 'Đang hiển thị' : 'Tạm ẩn'}</Badge>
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
