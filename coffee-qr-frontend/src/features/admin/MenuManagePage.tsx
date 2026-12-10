import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Search, Trash2, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCategories,
  useCreateProduct,
  useDeleteProduct,
  useProducts,
  useUpdateProduct,
} from '../../hooks/useProducts';
import type { Category, Product } from '../../types/product';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SelectField, TextField, TextareaField } from '../../components/ui/Field';
import { inputClass } from '../../components/ui/fieldStyles';
import { Modal } from '../../components/ui/Modal';
import { SkeletonList } from '../../components/ui/Skeleton';
import { Switch } from '../../components/ui/Switch';
import { formatCurrency, normalizeText } from '../../utils/format';
import { errorMessage } from '../../utils/problemDetail';

const productSchema = z.object({
  name: z.string().trim().min(1, 'Tên món không được để trống').max(150, 'Tối đa 150 ký tự'),
  categoryId: z.coerce.number().int().positive('Vui lòng chọn danh mục'),
  price: z.coerce
    .number({ invalid_type_error: 'Giá phải là số' })
    .int('Giá phải là số nguyên (VND)')
    .positive('Giá phải lớn hơn 0'),
  description: z.string().trim().max(500, 'Tối đa 500 ký tự').optional(),
  imageUrl: z
    .string()
    .trim()
    .max(500, 'Tối đa 500 ký tự')
    .refine((v) => v === '' || /^https?:\/\/.+/.test(v), 'URL ảnh phải bắt đầu bằng http:// hoặc https://')
    .optional(),
  available: z.boolean(),
});

type ProductFormValues = z.infer<typeof productSchema>;

export function MenuManagePage() {
  const products = useProducts();
  const categories = useCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const [keyword, setKeyword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<number | 'ALL'>('ALL');
  const [modalTarget, setModalTarget] = useState<Product | 'NEW' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeText(keyword);
    return [...(products.data ?? [])]
      .sort((a, b) => a.id - b.id)
      .filter((p) => {
        if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
        if (q && !normalizeText(p.name).includes(q)) return false;
        return true;
      });
  }, [products.data, keyword, categoryFilter]);

  const handleToggleAvailable = (product: Product, available: boolean) => {
    updateProduct.mutate(
      {
        id: product.id,
        // Gửi đầy đủ thông tin để an toàn với PUT
        input: {
          name: product.name,
          description: product.description ?? '',
          price: product.price,
          categoryId: product.categoryId,
          available,
        },
      },
      {
        onSuccess: () => toast.success(`${product.name}: ${available ? 'Còn món' : 'Hết món'}`),
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Quản lý món</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Thêm, sửa giá, bật/tắt trạng thái còn món hoặc xóa khỏi thực đơn
          </p>
        </div>
        <Button onClick={() => setModalTarget('NEW')} icon={<Plus className="size-4" aria-hidden />}>
          Thêm món mới
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="relative sm:col-span-2">
          <span className="sr-only">Tìm món theo tên</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm món theo tên..."
            className={`${inputClass} pl-10`}
          />
        </label>
        <label className="block">
          <span className="sr-only">Lọc theo danh mục</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
            className={inputClass}
          >
            <option value="ALL">Tất cả danh mục</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {products.isPending ? (
        <SkeletonList count={4} className="h-14" />
      ) : products.isError ? (
        <ErrorState error={products.error} onRetry={() => void products.refetch()} retrying={products.isFetching} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Utensils className="size-10" aria-hidden />}
          title="Không có món nào khớp bộ lọc"
          description="Thử đổi từ khóa tìm kiếm hoặc thêm món mới."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-stone-900">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Tên món</th>
                <th className="px-4 py-3">Danh mục</th>
                <th className="px-4 py-3">Giá</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3 font-mono text-xs text-stone-500">#{p.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.name}</p>
                    {p.description && <p className="line-clamp-1 text-xs text-stone-500">{p.description}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="coffee">{p.categoryName ?? `Danh mục #${p.categoryId}`}</Badge>
                  </td>
                  <td className="px-4 py-3 font-bold">{formatCurrency(p.price)}</td>
                  <td className="px-4 py-3">
                    <Switch
                      checked={p.available}
                      label={`Đổi trạng thái còn món cho ${p.name}`}
                      onText="Còn món"
                      offText="Hết món"
                      onChange={(next) => handleToggleAvailable(p, next)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setModalTarget(p)}
                        icon={<Pencil className="size-4" aria-hidden />}
                      >
                        Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        onClick={() => setDeleteTarget(p)}
                        icon={<Trash2 className="size-4" aria-hidden />}
                      >
                        Xóa
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ProductFormModal
        target={modalTarget}
        categories={categories.data ?? []}
        saving={createProduct.isPending || updateProduct.isPending}
        onClose={() => setModalTarget(null)}
        onSubmit={(values) => {
          if (modalTarget === 'NEW') {
            createProduct.mutate(values, {
              onSuccess: (saved) => {
                toast.success(`Đã thêm món "${saved.name}"`);
                setModalTarget(null);
              },
              onError: (err) => toast.error(errorMessage(err)),
            });
          } else if (modalTarget) {
            updateProduct.mutate(
              {
                id: modalTarget.id,
                input: {
                  name: values.name,
                  description: values.description ?? '',
                  price: values.price,
                  categoryId: values.categoryId,
                  available: values.available,
                },
              },
              {
                onSuccess: (saved) => {
                  toast.success(`Đã cập nhật món "${saved.name}"`);
                  setModalTarget(null);
                },
                onError: (err) => toast.error(errorMessage(err)),
              },
            );
          }
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Xóa món khỏi thực đơn?"
        message={deleteTarget ? `Bạn có chắc muốn xóa "${deleteTarget.name}" không? Thao tác này không thể hoàn tác.` : ''}
        confirmText="Xóa món"
        loading={deleteProduct.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteProduct.mutate(deleteTarget.id, {
            onSuccess: (res) => {
              toast.success(res.message);
              setDeleteTarget(null);
            },
            onError: (err) => toast.error(errorMessage(err)),
          });
        }}
      />
    </div>
  );
}

function ProductFormModal({
  target,
  categories,
  saving,
  onClose,
  onSubmit,
}: {
  target: Product | 'NEW' | null;
  categories: Category[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: ProductFormValues) => void;
}) {
  const isEdit = target !== null && target !== 'NEW';
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      categoryId: categories[0]?.id ?? 1,
      price: 25000,
      description: '',
      imageUrl: '',
      available: true,
    },
  });

  useEffect(() => {
    if (!target) return;
    if (target === 'NEW') {
      form.reset({
        name: '',
        categoryId: categories[0]?.id ?? 1,
        price: 25000,
        description: '',
        imageUrl: '',
        available: true,
      });
    } else {
      form.reset({
        name: target.name,
        categoryId: target.categoryId,
        price: target.price,
        description: target.description ?? '',
        imageUrl: target.imageUrl ?? '',
        available: target.available,
      });
    }
  }, [target, categories, form]);

  const availableValue = form.watch('available');

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={isEdit ? `Sửa món #${target.id}` : 'Thêm món mới'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" form="product-form" loading={saving}>
            {isEdit ? 'Lưu thay đổi' : 'Thêm món'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <TextField
          label="Tên món"
          required
          placeholder="Ví dụ: Cà phê sữa đá"
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Danh mục"
            required
            error={form.formState.errors.categoryId?.message}
            {...form.register('categoryId')}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Giá bán (VND)"
            type="number"
            inputMode="numeric"
            min={1000}
            step={1000}
            required
            error={form.formState.errors.price?.message}
            {...form.register('price')}
          />
        </div>
        <TextareaField
          label="Mô tả"
          placeholder="Mô tả ngắn về hương vị, thành phần..."
          error={form.formState.errors.description?.message}
          {...form.register('description')}
        />
        {!isEdit && (
          <TextField
            label="Đường dẫn ảnh (tùy chọn)"
            type="url"
            placeholder="https://..."
            hint="Để trống sẽ dùng biểu tượng tách cà phê mặc định"
            error={form.formState.errors.imageUrl?.message}
            {...form.register('imageUrl')}
          />
        )}
        <div className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2 dark:border-stone-800">
          <span className="text-sm font-medium">Trạng thái bán</span>
          <Switch
            checked={availableValue}
            label="Trạng thái còn món"
            onText="Còn món"
            offText="Hết món"
            onChange={(next) => form.setValue('available', next)}
          />
        </div>
      </form>
    </Modal>
  );
}
