import { cn } from '../../utils/cn';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Chữ hiển thị cạnh công tắc (trạng thái luôn có chữ, không chỉ dựa vào màu) */
  onText?: string;
  offText?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, onText, offText, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-green-600' : 'bg-stone-300 dark:bg-stone-600',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5.5' : 'translate-x-0.5',
          )}
        />
      </span>
      {(onText || offText) && <span className="text-sm font-medium">{checked ? onText : offText}</span>}
    </button>
  );
}
