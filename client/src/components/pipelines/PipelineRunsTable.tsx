import { useNavigate } from 'react-router-dom';
import { GitBranch } from 'lucide-react';
import type { PipelineRun } from '@/types';
import { formatDuration, timeAgo } from '@/utils/format';
import { pipelineStatus } from '@/utils/labels';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { StageDots } from './StageStrip';

export function PipelineRunsTable({ runs, showPipeline = true }: { runs: PipelineRun[]; showPipeline?: boolean }) {
  const navigate = useNavigate();
  return (
    <Table minWidth={showPipeline ? 900 : 720}>
      <THead>
        <Th>Run</Th>
        {showPipeline && <Th>Pipeline</Th>}
        <Th>Status</Th>
        <Th>Stages</Th>
        <Th>Source</Th>
        <Th className="text-right">Duration</Th>
        <Th className="text-right">Started</Th>
      </THead>
      <tbody>
        {runs.map((r) => (
          <Tr key={r._id} interactive onClick={() => navigate(`/pipelines/runs/${r._id}`)}>
            <Td className="font-mono text-xs font-medium">
              <span className="flex items-center gap-2">
                #{r.number} {r.isDemo && <DemoBadge />}
              </span>
            </Td>
            {showPipeline && <Td className="whitespace-nowrap">{r.pipelineName}</Td>}
            <Td>
              <StatusBadge meta={pipelineStatus[r.status]} pulse={r.status === 'running'} />
            </Td>
            <Td>
              <StageDots stages={r.stages} />
            </Td>
            <Td className="text-xs text-fg-muted">
              <span className="flex items-center gap-1 font-mono whitespace-nowrap">
                <GitBranch className="size-3.5" />
                {r.branch} · {r.commit}
              </span>
              <span className="text-[11px] text-fg-subtle">
                {r.trigger} by {r.triggeredBy}
              </span>
            </Td>
            <Td className="text-right tabular-nums text-fg-muted">{r.durationMs ? formatDuration(r.durationMs) : '—'}</Td>
            <Td className="text-right whitespace-nowrap text-fg-muted">{timeAgo(r.startedAt ?? r.createdAt)}</Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
