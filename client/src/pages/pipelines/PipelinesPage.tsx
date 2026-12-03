import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitBranch, Play, PlugZap, Settings, Workflow } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { pipelinesService } from '@/services/pipelines.service';
import { qk } from '@/services/queryKeys';
import type { PipelineRun, PipelineWithStats } from '@/types';
import { timeAgo } from '@/utils/format';
import { pipelineKind, pipelineStatus } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { PipelineRunsTable } from '@/components/pipelines/PipelineRunsTable';
import { StageStrip } from '@/components/pipelines/StageStrip';

function PipelineCard({ p }: { p: PipelineWithStats }) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const trigger = useMutation({
    mutationFn: () => pipelinesService.trigger(p._id),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['pipelines'] });
      toast.info(`${p.name} #${r.number} started`, 'Simulated run');
      navigate(`/pipelines/runs/${r._id}`);
    },
    onError: (e) => toast.error('Could not trigger pipeline', errorMessage(e)),
  });
  const running = p.lastStatus === 'running';
  const rate = p.stats.total ? Math.round((p.stats.success / p.stats.total) * 100) : null;
  const stages = p.latestRun?.stages ?? p.stages.map((name) => ({ name, status: 'pending' as const, durationMs: 0 }));

  return (
    <div className="flex flex-col rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-0.5 flex items-center gap-2 text-[11px] text-fg-subtle">
            {pipelineKind[p.kind]} {p.isDemo && <DemoBadge />}
          </p>
          <Link to={`/pipelines/${p._id}`} className="block truncate font-semibold hover:text-primary">
            {p.name}
          </Link>
        </div>
        <StatusBadge meta={pipelineStatus[p.lastStatus]} pulse={running} />
      </div>
      <p className="mt-1 line-clamp-2 min-h-10 text-[13px] text-fg-muted">{p.description}</p>
      <div className="mt-3">
        <StageStrip stages={stages} compact />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
        <span className="flex items-center gap-1 font-mono">
          <GitBranch className="size-3.5" />
          {p.branch}
        </span>
        {p.environment && <span>env: {p.environment}</span>}
        {rate !== null && (
          <span>
            {rate}% success · {p.stats.total} runs
          </span>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <span className="text-xs text-fg-subtle">{p.lastRunAt ? `Last run ${timeAgo(p.lastRunAt)}` : 'Never run'}</span>
        <Button size="xs" icon={<Play />} loading={trigger.isPending} disabled={running} onClick={() => trigger.mutate()}>
          {running ? 'Running…' : 'Run'}
        </Button>
      </div>
    </div>
  );
}

export default function PipelinesPage() {
  const integration = useQuery({ queryKey: qk.integration, queryFn: pipelinesService.integration });
  const list = useQuery({
    queryKey: qk.pipelines,
    queryFn: pipelinesService.list,
    refetchInterval: pollWhile<PipelineWithStats[]>((d) => !!d?.some((p) => p.lastStatus === 'running'), 2000),
  });
  const runFilters = { limit: 12 };
  const runs = useQuery({
    queryKey: qk.pipelineRuns(runFilters),
    queryFn: () => pipelinesService.runs(runFilters),
    refetchInterval: pollWhile<PipelineRun[]>((d) => !!d?.some((r) => r.status === 'running'), 2000),
  });
  const j = integration.data?.jenkins;

  return (
    <>
      <PageHeader title="CI/CD Pipelines" description="Jenkins-style pipelines for the web app, firmware and hardware validation, with stage-by-stage logs." />

      <Card className="mb-4">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
            <PlugZap className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              Jenkins integration
              <span className="rounded border border-warning/40 bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning">{j?.mode === 'live' ? 'Live' : 'Demo mode'}</span>
              {j?.configured && <span className="text-xs font-normal text-fg-subtle">URL saved: {j.url}</span>}
            </p>
            <p className="text-[13px] text-fg-muted">{integration.data?.message ?? 'Checking integration status…'}</p>
          </div>
          <Link to="/settings?tab=integrations">
            <Button icon={<Settings />}>Integration settings</Button>
          </Link>
        </div>
      </Card>

      {list.isLoading ? (
        <LoadingState className="py-16" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data?.length ? (
        <Card className="mb-4">
          <EmptyState icon={<Workflow />} title="No pipelines" description="Pipelines are created with the demo workspace. Register with demo data or run the seed script." />
        </Card>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {list.data.map((p) => (
            <PipelineCard key={p._id} p={p} />
          ))}
        </div>
      )}

      <Card>
        <CardHeader title="Recent runs" description="Latest 12 runs across all pipelines (simulated)." />
        {runs.isLoading ? <LoadingState /> : runs.isError ? <ErrorState error={runs.error} onRetry={() => runs.refetch()} /> : !runs.data?.length ? <EmptyState title="No runs yet" /> : <PipelineRunsTable runs={runs.data} />}
      </Card>
    </>
  );
}
