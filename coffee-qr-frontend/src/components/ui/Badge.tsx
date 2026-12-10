import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type BadgeTone = 'neutral' | 'coffee' | 'green' | 'orange' | 'red' | 'blue' | 'yellow';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-stone-100 text-stone-700 ring-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:ring-stone-600',
  coffee: 'bg-coffee-100 text-coffee-800 ring-coffee-300 dark:bg-coffee-800 dark:text-coffee-100 dark:ring-coffee-600',
  green: 'bg-green-100 text-green-800 ring-green-300 dark:bg-green-900/50 dark:text-green-200 dark:ring-green-700',
  orange: 'bg-orange-100 text-orange-800 ring-orange-300 dark:bg-orange-900/50 dark:text-orange-200 dark:ring-orange-700',
  red: 'bg-red-100 text-red-800 ring-red-300 dark:bg-red-900/50 dark:text-red-200 dark:ring-red-700',
  blue: 'bg-sky-100 text-sky-800 ring-sky-300 dark:bg-sky-900/50 dark:text-sky-200 dark:ring-sky-700',
  yellow: 'bg-yellow-100 text-yellow-900 ring-yellow-300 dark:bg-yellow-900/50 dark:text-yellow-100 dark:ring-yellow-700',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
