import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ExternalLink, Hammer, Settings2, Timer, Trash2, XCircle } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { firmwareService } from '@/services/firmware.service';
import { qk } from '@/services/queryKeys';
import type { FirmwareBuild } from '@/types';
import { formatDate } from '@/utils/format';
import { buildStatus } from '@/utils/labels';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { Field, Input } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { BuildsTable, MemoryUsage } from '@/components/firmware/BuildParts';
import { FirmwareFormModal } from '@/components/firmware/FirmwareFormModal';

const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

function BuildDialog({ open, onClose, defaults, onStart, pending }: { open: boolean; onClose: () => void; defaults: { version: string; branch: string }; onStart: (v: { version: string; branch: string }) => void; pending: boolean }) {
  const [version, setVersion] = useState(defaults.version);
  const [branch, setBranch] = useState(defaults.branch);
  const vErr = SEMVER.test(version.trim()) ? undefined : 'Use semantic versioning, e.g. 1.2.0';
  const bErr = /^[\w./-]+$/.test(branch.trim()) ? undefined : 'Invalid branch name';
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Start build"
      description="Simulated PlatformIO build. Logs stream as each step completes."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={<Hammer />} loading={pending} disabled={!!vErr || !!bErr} onClick={() => onStart({ version: version.trim(), branch: branch.trim() })}>
            Start build
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Version" required error={vErr}>
          {(a) => <Input {...a} value={version} onChange={(e) => setVersion(e.target.value)} className="font-mono" />}
        </Field>
        <Field label="Branch" required error={bErr}>
          {(a) => <Input {...a} value={branch} onChange={(e) => setBranch(e.target.value)} className="font-mono" />}
        </Field>
      </div>
    </Modal>
  );
}

export default function FirmwareDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [building, setBuilding] = useState(false);

  const isActive = (s?: string) => s === 'queued' || s === 'running';
  const fwQ = useQuery({ queryKey: qk.firmware(id), queryFn: () => firmwareService.get(id), refetchInterval: pollWhile<{ lastBuildStatus: string }>((d) => isActive(d?.lastBuildStatus), 2000) });
  const buildsQ = useQuery({
    queryKey: qk.builds({ firmware: id }),
    queryFn: () => firmwareService.builds({ firmware: id }),
    refetchInterval: pollWhile<FirmwareBuild[]>((d) => !!d?.some((b) => isActive(b.status)), 2000),
  });
  const fw = fwQ.data;
  useBreadcrumbLabel(fw?.name);

  const trigger = useMutation({
    mutationFn: (v: { version: string; branch: string }) => firmwareService.triggerBuild(id, v),
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ['firmware'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      toast.info(`Build #${b.number} queued`, 'Simulated build started');
      navigate(`/firmware/builds/${b._id}`);
    },
    onError: (e) => toast.error('Could not start build', errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => firmwareService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['firmware'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      toast.success('Firmware deleted', fw?.name);
      navigate('/firmware', { replace: true });
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  if (fwQ.isLoading) return <LoadingState className="py-24" />;
  if (fwQ.isError || !fw) return <ErrorState error={fwQ.error} onRetry={() => fwQ.refetch()} className="py-24" />;

  const builds = buildsQ.data ?? [];
  const done = builds.filter((b) => b.status === 'success' || b.status === 'failed');
  const ok = done.filter((b) => b.status === 'success').length;
  const latestOk = builds.find((b) => b.status === 'success');
  const avgMs = done.length ? done.reduce((s, b) => s + b.durationMs, 0) / done.length : 0;

  return (
    <>
      <Link to="/firmware" className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> Firmware
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {fw.name} {fw.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={fw.name}
        description={fw.description || undefined}
        meta={
          <>
            <StatusBadge meta={buildStatus[fw.lastBuildStatus]} pulse={isActive(fw.lastBuildStatus)} />
            <EngineBadge engine="simulated" />
          </>
        }
        actions={
          <>
            <Button icon={<Settings2 />} onClick={() => setEditing(true)}>
              Configure
            </Button>
            <Button variant="danger" icon={<Trash2 />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
            <Button variant="primary" icon={<Hammer />} disabled={isActive(fw.lastBuildStatus)} onClick={() => setBuilding(true)}>
              {isActive(fw.lastBuildStatus) ? 'Building…' : 'Build'}
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total builds" value={builds.length} icon={<Hammer />} tone="primary" hint={`Next build #${fw.nextBuildNumber}`} />
        <StatCard label="Success rate" value={done.length ? `${Math.round((ok / done.length) * 100)}%` : '—'} icon={ok === done.length ? <CheckCircle2 /> : <XCircle />} tone={done.length && ok / done.length < 0.8 ? 'warning' : 'success'} hint={`${ok} of ${done.length} finished builds`} />
        <StatCard label="Avg. duration" value={avgMs ? `${(avgMs / 1000).toFixed(1)}s` : '—'} icon={<Timer />} tone="info" hint="Simulated timings" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Build history" />
          {buildsQ.isLoading ? (
            <LoadingState />
          ) : buildsQ.isError ? (
            <ErrorState error={buildsQ.error} onRetry={() => buildsQ.refetch()} />
          ) : !builds.length ? (
            <EmptyState icon={<Hammer />} title="Not built yet" description="Start the first build to see logs and memory usage." action={<Button variant="primary" onClick={() => setBuilding(true)}>Build now</Button>} />
          ) : (
            <BuildsTable builds={builds} showFirmware={false} />
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Configuration" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'Project', value: <Link to={`/projects/${fw.project._id}`} className="hover:text-primary">{fw.project.key} · {fw.project.name}</Link> },
                  { label: 'Board', value: <span className="font-mono">{fw.board}</span> },
                  { label: 'Target MCU', value: fw.targetMcu },
                  { label: 'Platform', value: <span className="font-mono">{fw.platform}</span> },
                  { label: 'Framework', value: fw.framework === 'espidf' ? 'ESP-IDF' : 'Arduino' },
                  { label: 'Version', value: <span className="font-mono">v{fw.currentVersion}</span> },
                  { label: 'Branch', value: <span className="font-mono">{fw.branch}</span> },
                  {
                    label: 'Repository',
                    value: fw.repositoryUrl ? (
                      <a href={fw.repositoryUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-primary hover:underline">
                        {fw.repositoryUrl.replace(/^https?:\/\//, '')} <ExternalLink className="size-3 shrink-0" />
                      </a>
                    ) : (
                      'Not linked'
                    ),
                  },
                  { label: 'Created', value: formatDate(fw.createdAt) },
                ]}
              />
              <p className="mt-4 mb-1.5 text-xs font-medium text-fg-muted">Build flags</p>
              {fw.buildFlags.length ? (
                <pre className="overflow-x-auto rounded-md border border-line bg-surface-2/60 p-2 font-mono text-[11px] leading-5">{fw.buildFlags.join('\n')}</pre>
              ) : (
                <p className="text-xs text-fg-subtle">None</p>
              )}
            </CardBody>
          </Card>
          {latestOk && (
            <Card>
              <CardHeader title="Memory (last successful build)" description={`Build #${latestOk.number} · v${latestOk.version}`} />
              <CardBody className="space-y-4">
                <MemoryUsage label="Flash" used={latestOk.flashUsedKb} total={latestOk.flashTotalKb} />
                <MemoryUsage label="RAM" used={latestOk.ramUsedKb} total={latestOk.ramTotalKb} />
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <FirmwareFormModal open={editing} onClose={() => setEditing(false)} firmware={fw} />
      {building && <BuildDialog open onClose={() => setBuilding(false)} defaults={{ version: fw.currentVersion, branch: fw.branch }} pending={trigger.isPending} onStart={(v) => trigger.mutate(v)} />}
      <ConfirmDialog
        open={deleting}
        title="Delete firmware project?"
        message={`${fw.name} and its ${builds.length} build records will be permanently deleted.`}
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setDeleting(false)}
      />
    </>
  );
}
