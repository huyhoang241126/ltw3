import { cn } from '../../utils/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800', className)} />;
}

export function SkeletonList({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-label="Đang tải" className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={cn('h-20 w-full', className)} />
      ))}
      <span className="sr-only">Đang tải...</span>
    </div>
  );
}
