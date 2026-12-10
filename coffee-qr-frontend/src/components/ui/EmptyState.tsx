import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-coffee-200 px-6 py-12 text-center dark:border-stone-700">
      <div className="text-coffee-400 dark:text-stone-500">{icon ?? <Inbox className="size-10" aria-hidden />}</div>
      <p className="font-semibold">{title}</p>
      {description && <p className="max-w-sm text-sm text-stone-500 dark:text-stone-400">{description}</p>}
      {action}
    </div>
  );
}
