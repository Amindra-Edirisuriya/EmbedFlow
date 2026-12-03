import { Link } from 'react-router-dom';
import { CalendarClock, Cpu } from 'lucide-react';
import type { Project } from '@/types';
import { formatDate, isOverdue, timeAgo } from '@/utils/format';
import { projectStatus } from '@/utils/labels';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { ProgressBar } from '@/components/common/Progress';

export function ProjectCard({ project: p }: { project: Project }) {
  const overdue = isOverdue(p.targetDate, p.status);
  return (
    <Link to={`/projects/${p._id}`} className="group flex flex-col rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface-2/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <span className="font-mono text-[11px] text-fg-subtle">{p.key}</span>
            <span className="text-[11px] text-fg-subtle">·</span>
            <span className="text-[11px] text-fg-subtle">{p.category}</span>
            {p.isDemo && <DemoBadge />}
          </div>
          <h3 className="truncate text-sm font-semibold group-hover:text-primary">{p.name}</h3>
        </div>
        <StatusBadge meta={projectStatus[p.status]} />
      </div>
      <p className="mt-2 line-clamp-2 min-h-10 text-[13px] text-fg-muted">{p.description || 'No description'}</p>
      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-fg-muted">
          <Cpu className="size-3.5" />
          <span className="font-mono">{p.microcontroller}</span>
        </span>
        <span className="font-semibold tabular-nums">{p.progress}%</span>
      </div>
      <ProgressBar className="mt-2" value={p.progress} tone={p.progress >= 100 ? 'success' : 'primary'} label={`${p.name} progress`} />
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[11px] text-fg-subtle">
        <span className={overdue ? 'flex items-center gap-1 text-danger' : 'flex items-center gap-1'}>
          <CalendarClock className="size-3.5" />
          {p.targetDate ? `${overdue ? 'Overdue · ' : 'Target '}${formatDate(p.targetDate)}` : 'No target date'}
        </span>
        <span>Updated {timeAgo(p.updatedAt)}</span>
      </div>
    </Link>
  );
}
