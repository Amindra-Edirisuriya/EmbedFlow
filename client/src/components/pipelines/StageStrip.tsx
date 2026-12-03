import { Check, Circle, Loader2, Minus, X } from 'lucide-react';
import type { PipelineStage, StageStatus } from '@/types';
import { formatDuration } from '@/utils/format';
import { stageStatus } from '@/utils/labels';
import { cn } from '@/utils/cn';

const styles: Record<StageStatus, string> = {
  success: 'border-success/40 bg-success-soft text-success',
  failed: 'border-danger/50 bg-danger-soft text-danger',
  running: 'border-info/50 bg-info-soft text-info',
  pending: 'border-line bg-surface-2 text-fg-subtle',
  skipped: 'border-dashed border-line bg-transparent text-fg-subtle',
};

export function StageIcon({ status, className }: { status: StageStatus; className?: string }) {
  const c = cn('size-3.5 shrink-0', className);
  if (status === 'success') return <Check className={c} />;
  if (status === 'failed') return <X className={c} />;
  if (status === 'running') return <Loader2 className={cn(c, 'animate-spin')} />;
  if (status === 'skipped') return <Minus className={c} />;
  return <Circle className={c} />;
}

/**
 * Pipeline stages as a connected row. Each stage carries an icon and its name,
 * so status never relies on color alone.
 */
export function StageStrip({ stages, compact, selected, onSelect }: { stages: PipelineStage[]; compact?: boolean; selected?: number; onSelect?: (i: number) => void }) {
  return (
    <ol className="flex flex-wrap items-center gap-y-2" aria-label="Pipeline stages">
      {stages.map((s, i) => {
        const Tag = onSelect ? 'button' : 'span';
        return (
          <li key={s.name + i} className="flex items-center">
            {i > 0 && <span className={cn('h-px w-3', s.status === 'pending' || s.status === 'skipped' ? 'bg-line' : 'bg-line-strong')} aria-hidden />}
            <Tag
              {...(onSelect ? { type: 'button' as const, onClick: () => onSelect(i), 'aria-pressed': selected === i } : {})}
              title={`${s.name}: ${stageStatus[s.status].label}${s.durationMs ? ` · ${formatDuration(s.durationMs)}` : ''}`}
              className={cn(
                'flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap',
                compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
                styles[s.status],
                onSelect && 'cursor-pointer hover:brightness-110',
                selected === i && 'ring-2 ring-primary/60 ring-offset-1 ring-offset-surface',
              )}
            >
              <StageIcon status={s.status} />
              {s.name}
              {!compact && s.durationMs > 0 && <span className="font-normal opacity-75 tabular-nums">{formatDuration(s.durationMs)}</span>}
            </Tag>
          </li>
        );
      })}
    </ol>
  );
}

/** Dense stage summary for tables: one square per stage, icon-coded, name and status in the tooltip. */
export function StageDots({ stages }: { stages: PipelineStage[] }) {
  return (
    <ol className="flex items-center gap-1" aria-label={stages.map((s) => `${s.name}: ${stageStatus[s.status].label}`).join(', ')}>
      {stages.map((s, i) => (
        <li key={s.name + i} title={`${s.name}: ${stageStatus[s.status].label}${s.durationMs ? ` · ${formatDuration(s.durationMs)}` : ''}`} className={cn('flex size-5 items-center justify-center rounded border [&_svg]:size-3', styles[s.status])}>
          <StageIcon status={s.status} className="size-3" />
        </li>
      ))}
    </ol>
  );
}
