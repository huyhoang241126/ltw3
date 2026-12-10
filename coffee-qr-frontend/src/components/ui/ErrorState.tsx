import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from './Button';
import { errorMessage } from '../../utils/problemDetail';

interface ErrorStateProps {
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function ErrorState({ error, title = 'Không tải được dữ liệu', message, onRetry, retrying }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center dark:border-red-900 dark:bg-red-950/40"
    >
      <AlertTriangle className="size-10 text-red-600 dark:text-red-400" aria-hidden />
      <p className="font-semibold text-red-800 dark:text-red-200">{title}</p>
      <p className="text-sm text-red-700 dark:text-red-300">{message ?? (error ? errorMessage(error) : '')}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} loading={retrying} icon={<RotateCw className="size-4" aria-hidden />}>
          Thử lại
        </Button>
      )}
    </div>
  );
}
