import { Link } from 'react-router-dom';
import type { DashboardData } from '@/types';
import { projectStatus } from '@/utils/labels';
import { ProgressBar } from '@/components/common/Progress';
import { StatusBadge } from '@/components/common/Badge';

/** Magnitude per project as a bar list with direct value labels (no legend needed for one series). */
export function ProjectProgressList({ items }: { items: DashboardData['projectProgress'] }) {
  return (
    <ul className="space-y-3.5">
      {items.map((p) => (
        <li key={p._id}>
          <Link to={`/projects/${p._id}`} className="group block">
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="font-mono text-[11px] text-fg-subtle">{p.key}</span>
                <span className="truncate text-[13px] font-medium group-hover:text-primary">{p.name}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <StatusBadge meta={projectStatus[p.status]} />
                <span className="w-9 text-right text-[13px] font-semibold tabular-nums">{p.progress}%</span>
              </span>
            </div>
            <ProgressBar value={p.progress} tone={p.progress >= 100 ? 'success' : 'primary'} label={`${p.name} progress`} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
