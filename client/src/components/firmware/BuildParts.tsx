import { useNavigate } from 'react-router-dom';
import { GitBranch, GitCommitHorizontal } from 'lucide-react';
import type { FirmwareBuild } from '@/types';
import { formatDuration, timeAgo } from '@/utils/format';
import { buildStatus } from '@/utils/labels';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { ProgressBar } from '@/components/common/Progress';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { firmwareName } from './build';

/** Flash or RAM usage with a threshold tone: amber over 75%, red over 90%. */
export function MemoryUsage({ label, used, total }: { label: string; used: number; total: number }) {
  const pct = total ? (used / total) * 100 : 0;
  const tone = pct > 90 ? 'danger' : pct > 75 ? 'warning' : 'primary';
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-fg-muted">
          {used.toFixed(1)} / {total} KB · <span className="font-medium text-fg">{pct.toFixed(1)}%</span>
        </span>
      </div>
      <ProgressBar value={pct} tone={tone} label={`${label} usage`} className="h-2" />
    </div>
  );
}

export function BuildsTable({ builds, showFirmware = true }: { builds: FirmwareBuild[]; showFirmware?: boolean }) {
  const navigate = useNavigate();
  return (
    <Table minWidth={showFirmware ? 900 : 760}>
      <THead>
        <Th>Build</Th>
        {showFirmware && <Th>Firmware</Th>}
        <Th>Status</Th>
        <Th>Version</Th>
        <Th>Source</Th>
        <Th>Board</Th>
        <Th className="text-right">Duration</Th>
        <Th className="text-right">Started</Th>
      </THead>
      <tbody>
        {builds.map((b) => (
          <Tr key={b._id} interactive onClick={() => navigate(`/firmware/builds/${b._id}`)}>
            <Td className="font-mono text-xs font-medium">
              <span className="flex items-center gap-2">
                #{b.number} {b.isDemo && <DemoBadge />}
              </span>
            </Td>
            {showFirmware && <Td>{firmwareName(b)}</Td>}
            <Td>
              <StatusBadge meta={buildStatus[b.status]} pulse={b.status === 'running' || b.status === 'queued'} />
            </Td>
            <Td className="font-mono text-xs">v{b.version}</Td>
            <Td className="text-xs text-fg-muted">
              <span className="flex items-center gap-3 font-mono">
                <span className="flex items-center gap-1">
                  <GitBranch className="size-3.5" />
                  {b.branch}
                </span>
                <span className="flex items-center gap-1">
                  <GitCommitHorizontal className="size-3.5" />
                  {b.commit}
                </span>
              </span>
            </Td>
            <Td className="font-mono text-xs text-fg-muted">{b.board}</Td>
            <Td className="text-right tabular-nums text-fg-muted">{b.durationMs ? formatDuration(b.durationMs) : '—'}</Td>
            <Td className="text-right whitespace-nowrap text-fg-muted">{timeAgo(b.startedAt ?? b.createdAt)}</Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
