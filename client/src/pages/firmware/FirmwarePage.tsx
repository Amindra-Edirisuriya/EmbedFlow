import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, GitBranch, Hammer, Plus } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { firmwareService } from '@/services/firmware.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import type { Firmware, FirmwareBuild } from '@/types';
import { timeAgo } from '@/utils/format';
import { buildStatus } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { FilterBar } from '@/components/common/FilterBar';
import { Select } from '@/components/common/Form';
import { Notice } from '@/components/common/Notice';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { BuildsTable } from '@/components/firmware/BuildParts';
import { FirmwareFormModal } from '@/components/firmware/FirmwareFormModal';

const active = (s: string) => s === 'queued' || s === 'running';

function FirmwareCard({ fw }: { fw: Firmware }) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const build = useMutation({
    mutationFn: () => firmwareService.triggerBuild(fw._id),
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ['firmware'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      toast.info(`Build #${b.number} queued`, `${fw.name} v${b.version} (simulated)`);
      navigate(`/firmware/builds/${b._id}`);
    },
    onError: (e) => toast.error('Could not start build', errorMessage(e)),
  });
  const building = active(fw.lastBuildStatus);

  return (
    <div className="flex flex-col rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-0.5 flex items-center gap-2 text-[11px] text-fg-subtle">
            <span className="font-mono">{fw.project.key}</span> {fw.isDemo && <DemoBadge />}
          </p>
          <Link to={`/firmware/${fw._id}`} className="block truncate font-semibold hover:text-primary">
            {fw.name}
          </Link>
        </div>
        <StatusBadge meta={buildStatus[fw.lastBuildStatus]} pulse={building} />
      </div>
      <p className="mt-1 line-clamp-2 min-h-10 text-[13px] text-fg-muted">{fw.description || 'No description.'}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        <dt className="text-fg-subtle">Board</dt>
        <dd className="truncate font-mono">{fw.board}</dd>
        <dt className="text-fg-subtle">Framework</dt>
        <dd>{fw.framework === 'espidf' ? 'ESP-IDF' : 'Arduino'}</dd>
        <dt className="text-fg-subtle">Version</dt>
        <dd className="font-mono">v{fw.currentVersion}</dd>
        <dt className="text-fg-subtle">Branch</dt>
        <dd className="flex items-center gap-1 truncate font-mono">
          <GitBranch className="size-3" />
          {fw.branch}
        </dd>
      </dl>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <span className="text-xs text-fg-subtle">{fw.lastBuildAt ? `Last build ${timeAgo(fw.lastBuildAt)}` : 'Never built'}</span>
        <Button size="xs" icon={<Hammer />} loading={build.isPending} disabled={building} onClick={() => build.mutate()}>
          {building ? 'Building…' : 'Build'}
        </Button>
      </div>
    </div>
  );
}

export default function FirmwarePage() {
  const [params, setParams] = useSearchParams();
  const project = params.get('project') ?? '';
  const creating = params.get('new') === '1';

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }) });
  const list = useQuery({
    queryKey: qk.firmwareList(project || undefined),
    queryFn: () => firmwareService.list(project || undefined),
    refetchInterval: pollWhile<Firmware[]>((d) => !!d?.some((f) => active(f.lastBuildStatus)), 2000),
  });
  const buildFilters = { project: project || undefined, limit: 15 };
  const builds = useQuery({
    queryKey: qk.builds(buildFilters),
    queryFn: () => firmwareService.builds(buildFilters),
    refetchInterval: pollWhile<FirmwareBuild[]>((d) => !!d?.some((b) => active(b.status)), 2000),
  });

  return (
    <>
      <PageHeader
        title="Firmware"
        description="PlatformIO-style firmware projects for ESP32 and Arduino boards, with build history, logs and memory usage."
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setParam('new', '1')}>
            Add firmware
          </Button>
        }
      />
      <Notice tone="simulated" title="Simulated build engine" className="mb-4">
        Builds run through a simulator that produces PlatformIO-style logs and memory reports. No compiler runs and no binaries are produced; artifact downloads are JSON manifests. Connect a PlatformIO worker to run real builds.
      </Notice>

      <FilterBar>
        <Select aria-label="Filter by project" value={project} onChange={(e) => setParam('project', e.target.value)} className="sm:w-64">
          <option value="">All projects</option>
          {projects.data?.map((p) => (
            <option key={p._id} value={p._id}>
              {p.key} · {p.name}
            </option>
          ))}
        </Select>
      </FilterBar>

      {list.isLoading ? (
        <LoadingState className="py-16" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data?.length ? (
        <Card className="mb-4">
          <EmptyState
            icon={<Cpu />}
            title={project ? 'No firmware in this project' : 'No firmware projects yet'}
            description="Add a firmware project to configure a board, framework and repository, then trigger builds."
            action={
              <Button variant="primary" icon={<Plus />} onClick={() => setParam('new', '1')}>
                Add firmware
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.data.map((fw) => (
            <FirmwareCard key={fw._id} fw={fw} />
          ))}
        </div>
      )}

      <Card>
        <CardHeader title="Recent builds" description="Latest 15 builds across the selected firmware projects." />
        {builds.isLoading ? (
          <LoadingState />
        ) : builds.isError ? (
          <ErrorState error={builds.error} onRetry={() => builds.refetch()} />
        ) : !builds.data?.length ? (
          <EmptyState icon={<Hammer />} title="No builds yet" description="Trigger a build from a firmware project." />
        ) : (
          <BuildsTable builds={builds.data} />
        )}
      </Card>

      <FirmwareFormModal open={creating} onClose={() => setParam('new', '')} defaultProject={project} />
    </>
  );
}
