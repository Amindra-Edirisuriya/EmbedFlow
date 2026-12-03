import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, GitBranch, GitCommitHorizontal } from 'lucide-react';
import { pollWhile } from '@/hooks/usePolling';
import { pipelinesService } from '@/services/pipelines.service';
import { qk } from '@/services/queryKeys';
import type { PipelineRun } from '@/types';
import { formatDateTime, formatDuration } from '@/utils/format';
import { pipelineKind, pipelineStatus, stageStatus } from '@/utils/labels';
import { cn } from '@/utils/cn';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { LogViewer } from '@/components/common/LogViewer';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState, LoadingState } from '@/components/common/States';
import { StageIcon, StageStrip } from '@/components/pipelines/StageStrip';

/** Index of the stage worth showing by default: running, else failed, else the last that ran. */
function focusStage(run: PipelineRun): number {
  const running = run.stages.findIndex((s) => s.status === 'running');
  if (running >= 0) return running;
  const failed = run.stages.findIndex((s) => s.status === 'failed');
  if (failed >= 0) return failed;
  const ran = run.stages.map((s) => s.status).lastIndexOf('success');
  return Math.max(0, ran);
}

export default function PipelineRunPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.pipelineRun(id), queryFn: () => pipelinesService.run(id), refetchInterval: pollWhile<PipelineRun>((d) => d?.status === 'running', 1000) });
  const run = q.data;
  // null = follow the active stage automatically; a number = the user picked a stage
  const [picked, setPicked] = useState<number | null>(null);
  useBreadcrumbLabel(run ? `${run.pipelineName} #${run.number}` : undefined);

  const running = run?.status === 'running';
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) {
      qc.invalidateQueries({ queryKey: ['pipelines'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
    wasRunning.current = running;
  }, [running, qc]);

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !run) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const index = picked ?? focusStage(run);
  const stage = run.stages[index];

  return (
    <>
      <Link to={`/pipelines/${run.pipeline}`} className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> {run.pipelineName}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {run.pipelineName} <span className="font-normal text-fg-muted">#{run.number}</span> {run.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={`${run.pipelineName} #${run.number}`}
        meta={
          <>
            <StatusBadge meta={pipelineStatus[run.status]} pulse={running} />
            <EngineBadge engine={run.engine} />
            <span className="flex items-center gap-1 font-mono text-xs text-fg-muted">
              <GitBranch className="size-3.5" /> {run.branch}
            </span>
            <span className="flex items-center gap-1 font-mono text-xs text-fg-muted">
              <GitCommitHorizontal className="size-3.5" /> {run.commit}
            </span>
          </>
        }
      />

      <Card className="mb-4">
        <CardHeader title="Stages" description="Select a stage to view its log." />
        <CardBody>
          <StageStrip stages={run.stages} selected={index} onSelect={setPicked} />
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title={
              <span className={cn('flex items-center gap-2', stage?.status === 'failed' && 'text-danger')}>
                {stage && <StageIcon status={stage.status} />}
                {stage?.name ?? 'Stage'} log
              </span>
            }
            description={stage ? `${stageStatus[stage.status].label}${stage.durationMs ? ` · ${formatDuration(stage.durationMs)}` : ''}` : undefined}
          />
          <CardBody>
            <LogViewer
              lines={stage?.logs ?? []}
              streaming={stage?.status === 'running'}
              className="[&>div]:max-h-[520px]"
              emptyText={stage?.status === 'pending' ? 'This stage has not started yet.' : stage?.status === 'skipped' ? 'Skipped because an earlier stage failed.' : 'No output.'}
            />
          </CardBody>
        </Card>
        <Card className="self-start">
          <CardHeader title="Run details" />
          <CardBody>
            <DescriptionList
              items={[
                { label: 'Pipeline type', value: pipelineKind[run.kind] },
                { label: 'Trigger', value: <span className="capitalize">{run.trigger}</span> },
                { label: 'Triggered by', value: run.triggeredBy },
                { label: 'Environment', value: run.environment || '—' },
                { label: 'Started', value: formatDateTime(run.startedAt ?? run.createdAt) },
                { label: 'Duration', value: running ? 'In progress' : formatDuration(run.durationMs) },
                { label: 'Engine', value: run.engine === 'jenkins' ? 'Jenkins' : 'Simulated (demo mode)' },
              ]}
            />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
