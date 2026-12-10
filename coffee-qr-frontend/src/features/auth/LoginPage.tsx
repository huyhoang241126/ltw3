import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { Coffee, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/authContext';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { SHOP_NAME } from '../../utils/env';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Vui lòng nhập tài khoản'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type LoginValues = z.infer<typeof loginSchema>;

/** Giao diện /login dựng sẵn cho giai đoạn auth-service + JWT (ADMIN, STAFF, KITCHEN, CUSTOMER) */
export function LoginPage() {
  const { enabled, login } = useAuth();
  const [loading, setLoading] = useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setLoading(true);
    try {
      await login(values.username, values.password);
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Chưa bật xác thực JWT');
    } finally {
      setLoading(false);
    }
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-coffee-600 text-white">
          <Coffee className="size-8" aria-hidden />
        </span>
        <h1 className="text-2xl font-extrabold">Đăng nhập {SHOP_NAME}</h1>
        <Badge tone={enabled ? 'green' : 'yellow'}>
          {enabled ? 'Chế độ JWT đang bật' : 'Bản demo: VITE_AUTH_ENABLED=false'}
        </Badge>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-900" noValidate>
        <TextField
          label="Tài khoản"
          autoComplete="username"
          placeholder="admin"
          error={form.formState.errors.username?.message}
          {...form.register('username')}
        />
        <TextField
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          error={form.formState.errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" size="lg" fullWidth loading={loading} icon={<KeyRound className="size-4" aria-hidden />}>
          Đăng nhập
        </Button>
        <p className="text-center text-xs text-stone-500">
          Khung giao diện chuẩn bị cho giai đoạn <code>auth-service</code> (4 vai trò: ADMIN, STAFF, KITCHEN, CUSTOMER).{' '}
          <Link to="/" className="font-semibold text-coffee-700 underline dark:text-coffee-300">
            Về trang chọn vai trò
          </Link>
        </p>
      </form>
    </main>
  );
}
