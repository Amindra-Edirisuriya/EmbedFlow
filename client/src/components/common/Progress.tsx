import { cn } from '@/utils/cn';

export function ProgressBar({ value, className, tone = 'primary', label }: { value: number; className?: string; tone?: 'primary' | 'success' | 'warning' | 'danger'; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const color = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' }[tone];
  return (
    <div role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? 'Progress'} className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${v}%` }} />
    </div>
  );
}

