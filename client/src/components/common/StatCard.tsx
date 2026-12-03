import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import type { Tone } from '@/utils/labels';

const iconTones: Record<Tone, string> = {
  neutral: 'text-fg-muted bg-surface-2',
  primary: 'text-primary bg-primary-soft',
  success: 'text-success bg-success-soft',
  warning: 'text-warning bg-warning-soft',
  danger: 'text-danger bg-danger-soft',
  info: 'text-info bg-info-soft',
  violet: 'text-violet bg-violet-soft',
};

export function StatCard({ label, value, icon, tone = 'neutral', hint, to }: { label: string; value: ReactNode; icon: ReactNode; tone?: Tone; hint?: ReactNode; to?: string }) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-fg-muted">{label}</p>
        <span className={cn('flex size-7 items-center justify-center rounded-md [&_svg]:size-4', iconTones[tone])}>{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-fg-subtle">{hint}</p>}
    </>
  );
  const cls = 'block rounded-lg border border-line bg-surface p-4 transition-colors';
  return to ? (
    <Link to={to} className={cn(cls, 'hover:border-line-strong hover:bg-surface-2/40')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
