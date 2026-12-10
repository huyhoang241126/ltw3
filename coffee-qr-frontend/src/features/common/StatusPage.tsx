import type { ReactNode } from 'react';
import { Coffee } from 'lucide-react';

interface StatusPageProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

/** Trang thông báo toàn màn hình (QR sai, bàn không tồn tại, 404...) */
export function StatusPage({ icon, title, description, action }: StatusPageProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-coffee-100 text-coffee-600 dark:bg-stone-800 dark:text-coffee-300">
        {icon ?? <Coffee className="size-10" aria-hidden />}
      </div>
      <h1 className="text-2xl font-bold">{title}</h1>
      {description && <p className="max-w-sm text-stone-600 dark:text-stone-400">{description}</p>}
      {action}
    </main>
  );
}
