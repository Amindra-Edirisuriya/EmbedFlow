import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, FileArchive, GitBranch, GitCommitHorizontal } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { firmwareService } from '@/services/firmware.service';
import { qk } from '@/services/queryKeys';
import type { FirmwareBuild } from '@/types';
import { formatBytes, formatDateTime, formatDuration } from '@/utils/format';
import { buildStatus } from '@/utils/labels';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { LogViewer } from '@/components/common/LogViewer';
import { Notice } from '@/components/common/Notice';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState, LoadingState } from '@/components/common/States';
import { MemoryUsage } from '@/components/firmware/BuildParts';
import { firmwareName } from '@/components/firmware/build';

const isActive = (b?: FirmwareBuild) => b?.status === 'queued' || b?.status === 'running';

export default function BuildDetailPage() {
  const { id = '' } = useParams();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.build(id), queryFn: () => firmwareService.build(id), refetchInterval: pollWhile<FirmwareBuild>(isActive, 1000) });
  const b = q.data;
  useBreadcrumbLabel(b ? `Build #${b.number}` : undefined);

  // When the build finishes, refresh lists that show its status.
  const wasActive = useRef(false);
  const active = isActive(b);
  useEffect(() => {
    if (wasActive.current && !active) {
      qc.invalidateQueries({ queryKey: ['firmware'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
    wasActive.current = active;
  }, [active, qc]);

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !b) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const fw = typeof b.firmware === 'string' ? null : b.firmware;
  const project = typeof b.project === 'string' ? null : b.project;
  const name = firmwareName(b);

  const download = async () => {
    try {
      await firmwareService.downloadArtifact(b._id, b.artifact.fileName || `${name}-${b.version}`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    }
  };

  return (
    <>
      <Link to={fw ? `/firmware/${fw._id}` : '/firmware'} className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> {name}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            Build #{b.number} <span className="font-normal text-fg-muted">· {name}</span> {b.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={`Build #${b.number} · ${name}`}
        meta={
          <>
            <StatusBadge meta={buildStatus[b.status]} pulse={active} />
            <EngineBadge engine={b.engine} />
            <span className="flex items-center gap-1 font-mono text-xs text-fg-muted">
              <GitBranch className="size-3.5" /> {b.branch}
            </span>
            <span className="flex items-center gap-1 font-mono text-xs text-fg-muted">
              <GitCommitHorizontal className="size-3.5" /> {b.commit}
            </span>
          </>
        }
        actions={
          b.status === 'success' && (
            <Button icon={<Download />} onClick={download}>
              Artifact manifest
            </Button>
          )
        }
      />

      {b.status === 'failed' && b.errorSummary && (
        <Notice tone="warning" title="Build failed" className="mb-4">
          <span className="font-mono text-xs">{b.errorSummary}</span>
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Build log" description={active ? 'Streaming… updates every second' : `${b.logs?.length ?? 0} lines`} />
          <CardBody>
            <LogViewer lines={b.logs ?? []} streaming={active} className="[&>div]:max-h-[560px]" emptyText="Waiting for the build worker…" />
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'Version', value: <span className="font-mono">v{b.version}</span> },
                  { label: 'Environment', value: <span className="font-mono">{b.environment}</span> },
                  { label: 'Framework', value: fw?.framework === 'espidf' ? 'ESP-IDF' : 'Arduino' },
                  { label: 'Project', value: project ? <Link to={`/projects/${project._id}`} className="hover:text-primary">{project.key} · {project.name}</Link> : '—' },
                  { label: 'Triggered by', value: b.triggeredBy },
                  { label: 'Started', value: formatDateTime(b.startedAt ?? b.createdAt) },
                  { label: 'Duration', value: active ? 'In progress' : b.durationMs ? formatDuration(b.durationMs) : '—' },
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Memory usage" />
            <CardBody className="space-y-4">
              {b.status === 'success' ? (
                <>
                  <MemoryUsage label="Flash" used={b.flashUsedKb} total={b.flashTotalKb} />
                  <MemoryUsage label="RAM" used={b.ramUsedKb} total={b.ramTotalKb} />
                </>
              ) : (
                <p className="text-sm text-fg-subtle">{active ? 'Available once linking completes.' : 'Not available: the build did not link.'}</p>
              )}
            </CardBody>
          </Card>
          {b.status === 'success' && b.artifact?.fileName && (
            <Card>
              <CardHeader title="Artifact" icon={<FileArchive />} />
              <CardBody>
                <DescriptionList
                  items={[
                    { label: 'File', value: <span className="font-mono text-xs break-all">{b.artifact.fileName}</span> },
                    { label: 'Size', value: formatBytes(b.artifact.sizeBytes) },
                    { label: 'SHA-256', value: <span className="font-mono text-[11px] break-all">{b.artifact.sha256}</span> },
                  ]}
                />
                <p className="mt-3 text-xs text-fg-subtle">Simulated: the download is a JSON manifest, not a flashable binary.</p>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
