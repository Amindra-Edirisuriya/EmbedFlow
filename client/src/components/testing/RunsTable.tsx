import { useNavigate } from 'react-router-dom';
import type { TestRun } from '@/types';
import { formatDuration, timeAgo } from '@/utils/format';
import { runStatus, testCategory } from '@/utils/labels';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';

/** Compact pass / pending / fail counts for a run. */
export function RunCounts({ run }: { run: Pick<TestRun, 'passed' | 'failed' | 'pending' | 'skipped'> }) {
  return (
    <span className="flex items-center gap-3 text-xs tabular-nums">
      <span className="text-success">{run.passed} passed</span>
      {run.failed > 0 && <span className="text-danger">{run.failed} failed</span>}
      {run.pending > 0 && <span className="text-warning">{run.pending} pending</span>}
      {run.skipped > 0 && <span className="text-fg-subtle">{run.skipped} skipped</span>}
    </span>
  );
}

export function RunsTable({ runs, showSuite = true }: { runs: TestRun[]; showSuite?: boolean }) {
  const navigate = useNavigate();
  return (
    <Table minWidth={showSuite ? 860 : 640}>
      <THead>
        <Th>Run</Th>
        {showSuite && <Th>Suite</Th>}
        {showSuite && <Th>Category</Th>}
        <Th>Status</Th>
        <Th>Results</Th>
        <Th className="text-right">Duration</Th>
        <Th className="text-right">Started</Th>
      </THead>
      <tbody>
        {runs.map((r) => (
          <Tr key={r._id} interactive onClick={() => navigate(`/testing/runs/${r._id}`)}>
            <Td className="font-mono text-xs font-medium">
              <span className="flex items-center gap-2">
                #{r.number} {r.isDemo && <DemoBadge />}
              </span>
            </Td>
            {showSuite && <Td className="max-w-64 truncate">{r.suiteName}</Td>}
            {showSuite && <Td className="text-fg-muted">{testCategory[r.category]}</Td>}
            <Td>
              <StatusBadge meta={runStatus[r.status]} pulse={r.status === 'running'} />
            </Td>
            <Td>{r.status === 'running' ? <span className="text-xs text-fg-subtle">Running…</span> : <RunCounts run={r} />}</Td>
            <Td className="text-right tabular-nums text-fg-muted">{r.durationMs ? formatDuration(r.durationMs) : '—'}</Td>
            <Td className="text-right whitespace-nowrap text-fg-muted">{timeAgo(r.startedAt ?? r.createdAt)}</Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
