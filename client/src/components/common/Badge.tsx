import type { ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { StatusMeta, Tone } from '@/utils/labels';

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-fg-muted ring-line-strong',
  primary: 'bg-primary-soft text-primary ring-primary/25',
  success: 'bg-success-soft text-success ring-success/25',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  danger: 'bg-danger-soft text-danger ring-danger/25',
  info: 'bg-info-soft text-info ring-info/25',
  violet: 'bg-violet-soft text-violet ring-violet/25',
};
const dots: Record<Tone, string> = {
  neutral: 'bg-fg-subtle',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  violet: 'bg-violet',
};

export function Badge({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex h-5 shrink-0 items-center gap-1.5 rounded px-1.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset', tones[tone], className)}>
      {dot && <span className={cn('size-1.5 rounded-full', dots[tone])} />}
      {children}
    </span>
  );
}

export function StatusBadge({ meta, pulse }: { meta: StatusMeta; pulse?: boolean }) {
  return (
    <Badge tone={meta.tone} className="gap-1.5">
      <span className="relative flex size-1.5">
        {pulse && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-75', dots[meta.tone])} />}
        <span className={cn('relative inline-flex size-1.5 rounded-full', dots[meta.tone])} />
      </span>
      {meta.label}
    </Badge>
  );
}

/** Marks records that come from the demonstration dataset. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span title="Demonstration data" className={cn('inline-flex h-[18px] items-center rounded border border-dashed border-line-strong px-1 text-[10px] font-medium tracking-wide text-fg-subtle uppercase', className)}>
      Demo
    </span>
  );
}

/** Shows whether a result came from a simulator or a real check. */
export function EngineBadge({ engine }: { engine: 'simulated' | 'local' | 'platformio' | 'jenkins' }) {
  if (engine === 'simulated')
    return (
      <Badge tone="warning" className="gap-1">
        <FlaskConical className="size-3" />
        Simulated
      </Badge>
    );
  return <Badge tone="success">{engine === 'local' ? 'Real check' : 'Live'}</Badge>;
}
