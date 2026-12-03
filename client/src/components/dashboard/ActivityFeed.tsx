import { Link } from 'react-router-dom';
import { Boxes, Cpu, FileBarChart, FolderKanban, GitBranch, ListChecks, ShieldCheck, TableProperties, Activity as Wave, Hammer } from 'lucide-react';
import type { Activity, ActivityType } from '@/types';
import { cn } from '@/utils/cn';
import { timeAgo } from '@/utils/format';
import { EmptyState } from '@/components/common/States';

const ICONS: Record<ActivityType, typeof Cpu> = {
  project: FolderKanban,
  design: Cpu,
  validation: ShieldCheck,
  component: Boxes,
  bom: TableProperties,
  firmware: Wave,
  build: Hammer,
  test: ListChecks,
  pipeline: GitBranch,
  report: FileBarChart,
};
const STATUS_DOT: Record<string, string> = { success: 'bg-success', passed: 'bg-success', failed: 'bg-danger', warnings: 'bg-warning', partial: 'bg-warning' };

export function ActivityFeed({ items, empty = 'No activity yet' }: { items: Activity[]; empty?: string }) {
  if (!items.length) return <EmptyState title={empty} description="Actions on projects, designs, builds and pipelines appear here." />;
  return (
    <ol className="relative">
      {items.map((a, i) => {
        const Icon = ICONS[a.type] ?? FolderKanban;
        const body = (
          <>
            <p className="text-[13px] leading-snug text-fg">{a.message}</p>
            <p className="mt-0.5 text-[11px] text-fg-subtle">
              {a.actor} · {timeAgo(a.createdAt)}
            </p>
          </>
        );
        return (
          <li key={a._id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < items.length - 1 && <span className="absolute top-7 bottom-0 left-[13px] w-px bg-line" aria-hidden />}
            <span className="relative flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-fg-muted">
              <Icon className="size-3.5" />
              {a.status && STATUS_DOT[a.status] && <span className={cn('absolute -top-0.5 -right-0.5 size-2 rounded-full ring-2 ring-surface', STATUS_DOT[a.status])} />}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              {a.link ? (
                <Link to={a.link} className="block rounded hover:text-primary">
                  {body}
                </Link>
              ) : (
                body
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
