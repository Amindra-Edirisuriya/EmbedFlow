import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Play } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { pipelinesService } from '@/services/pipelines.service';
import { qk } from '@/services/queryKeys';
import type { PipelineDetail } from '@/types';
import { formatDuration } from '@/utils/format';
import { pipelineKind, pipelineStatus } from '@/utils/labels';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { PipelineRunsTable } from '@/components/pipelines/PipelineRunsTable';

export default function PipelineDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: qk.pipeline(id), queryFn: () => pipelinesService.get(id), refetchInterval: pollWhile<PipelineDetail>((d) => d?.lastStatus === 'running', 2000) });
  const p = q.data;
  useBreadcrumbLabel(p?.name);

  const trigger = useMutation({
    mutationFn: () => pipelinesService.trigger(id),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['pipelines'] });
      toast.info(`Run #${r.number} started`, 'Simulated run');
      navigate(`/pipelines/runs/${r._id}`);
    },
    onError: (e) => toast.error('Could not trigger pipeline', errorMessage(e)),
  });

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !p) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const finished = p.runs.filter((r) => r.status !== 'running');
  const ok = finished.filter((r) => r.status === 'success').length;
  const avg = finished.length ? finished.reduce((s, r) => s + r.durationMs, 0) / finished.length : 0;
  // Which stage fails most often across recorded runs
  const failCounts = new Map<string, number>();
  for (const r of finished) {
    const f = r.stages.find((s) => s.status === 'failed');
    if (f) failCounts.set(f.name, (failCounts.get(f.name) ?? 0) + 1);
  }
  const flakiest = [...failCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const running = p.lastStatus === 'running';

  return (
    <>
      <Link to="/pipelines" className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> CI/CD Pipelines
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {p.name} {p.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={p.name}
        description={p.description}
        meta={
          <>
            <StatusBadge meta={pipelineStatus[p.lastStatus]} pulse={running} />
            <EngineBadge engine="simulated" />
          </>
        }
        actions={
          <Button variant="primary" icon={<Play />} loading={trigger.isPending} disabled={running} onClick={() => trigger.mutate()}>
            {running ? 'Running…' : 'Run pipeline'}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Run history" description="Last 30 runs" />
          {p.runs.length ? <PipelineRunsTable runs={p.runs} showPipeline={false} /> : <EmptyState icon={<Play />} title="Never run" description="Trigger the pipeline to see stages and logs." />}
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Health" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'Success rate', value: finished.length ? `${Math.round((ok / finished.length) * 100)}%` : '—' },
                  { label: 'Finished runs', value: finished.length },
                  { label: 'Avg. duration', value: avg ? formatDuration(avg) : '—' },
                  { label: 'Most failing stage', value: flakiest ? `${flakiest[0]} (${flakiest[1]}×)` : 'None' },
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Configuration" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'Type', value: pipelineKind[p.kind] },
                  { label: 'Project', value: p.project ? <Link to={`/projects/${p.project._id}`} className="hover:text-primary">{p.project.key} · {p.project.name}</Link> : 'Workspace' },
                  { label: 'Repository', value: <span className="font-mono text-xs break-all">{p.repository || '—'}</span> },
                  { label: 'Branch', value: <span className="font-mono">{p.branch}</span> },
                  { label: 'Jenkins job', value: <span className="font-mono text-xs break-all">{p.jenkinsJob || '—'}</span> },
                  { label: 'Environment', value: p.environment || '—' },
                ]}
              />
              <p className="mt-4 mb-2 text-xs font-medium text-fg-muted">Stages</p>
              <ol className="space-y-1 text-[13px]">
                {p.stages.map((s, i) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="w-4 text-right font-mono text-[11px] text-fg-subtle">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
