import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Coffee } from 'lucide-react';
import { toast } from 'sonner';
import { useRegisterCustomer } from '../../hooks/useCustomer';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { errorMessage } from '../../utils/problemDetail';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Vui lòng nhập tên (ít nhất 2 ký tự)').max(100, 'Tối đa 100 ký tự'),
  phone: z
    .string()
    .trim()
    .max(20, 'Tối đa 20 ký tự')
    .regex(/^[0-9+ ]*$/, 'Số điện thoại chỉ gồm chữ số')
    .optional(),
});
type FormValues = z.infer<typeof schema>;

/** Hỏi tên khách → POST /users (backend bắt buộc userId khi đặt đơn) */
export function WelcomeForm({ tableCode }: { tableCode: string }) {
  const register = useRegisterCustomer();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { fullName: '', phone: '' } });

  const onSubmit = form.handleSubmit((values) =>
    register.mutate(
      { fullName: values.fullName, phone: values.phone || undefined },
      {
        onSuccess: (user) => toast.success(`Chào mừng ${user.fullName}!`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    ),
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-coffee-600 text-white">
          <Coffee className="size-8" aria-hidden />
        </span>
        <h1 className="text-2xl font-bold">Chào mừng đến quán!</h1>
        <p className="text-stone-600 dark:text-stone-400">Bạn đang ngồi tại bàn {tableCode}. Cho quán biết tên để tiện gọi món nhé.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900" noValidate>
        <TextField
          label="Tên của bạn"
          required
          autoComplete="name"
          placeholder="Ví dụ: Minh Anh"
          error={form.formState.errors.fullName?.message}
          {...form.register('fullName')}
        />
        <TextField
          label="Số điện thoại (không bắt buộc)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={form.formState.errors.phone?.message}
          {...form.register('phone')}
        />
        <Button type="submit" size="lg" fullWidth loading={register.isPending}>
          Bắt đầu gọi món
        </Button>
      </form>
    </main>
  );
}
