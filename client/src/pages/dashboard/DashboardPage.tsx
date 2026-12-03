import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Cpu, FolderKanban, Hammer, Plus, Rocket } from 'lucide-react';
import { dashboardService } from '@/services/dashboard.service';
import { qk } from '@/services/queryKeys';
import { useAuth } from '@/features/auth/context';
import type { DashboardData, FirmwareBuild } from '@/types';
import { formatDuration, timeAgo } from '@/utils/format';
import { buildStatus, fileType, validationStatus, validationType } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { Notice } from '@/components/common/Notice';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState, Skeleton, EmptyState } from '@/components/common/States';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { BuildTrendChart } from '@/components/dashboard/BuildTrendChart';
import { ProjectProgressList } from '@/components/dashboard/ProjectProgressList';
import { ValidationChart } from '@/components/dashboard/ValidationChart';
import { ProjectsTable } from '@/components/projects/ProjectsTable';

const fwName = (b: FirmwareBuild) => (typeof b.firmware === 'object' ? b.firmware.name : 'Firmware');

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[104px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Skeleton className="h-80 xl:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: qk.dashboard, queryFn: () => dashboardService.get(14), refetchInterval: 30_000 });
  const firstName = user?.name.split(' ')[0];

  return (
    <>
      <PageHeader
        documentTitle="Overview"
        title={`Engineering overview`}
        description={firstName ? `Welcome back, ${firstName}. Here is the state of your hardware, firmware and delivery work.` : undefined}
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => navigate('/projects?new=1')}>
            New project
          </Button>
        }
      />
      {query.isLoading ? <DashboardSkeleton /> : query.isError || !query.data ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : <DashboardBody d={query.data} />}
    </>
  );
}

function DashboardBody({ d }: { d: DashboardData }) {
  const s = d.stats;
  if (s.totalProjects === 0)
    return (
      <Card>
        <EmptyState
          icon={<FolderKanban />}
          title="No projects yet"
          description="Create your first project to start tracking hardware designs, firmware builds and tests."
          action={
            <Link to="/projects?new=1">
              <Button variant="primary" icon={<Plus />}>
                Create project
              </Button>
            </Link>
          }
        />
      </Card>
    );
  return (
    <div className="space-y-4">
      {d.hasDemoData && (
        <Notice tone="simulated" title="Demonstration data">
          Sample projects are marked <DemoBadge className="mx-0.5 align-middle" />. ERC/DRC, PlatformIO builds, test runs and Jenkins pipelines are produced by simulators until those integrations are connected. File
          integrity checks on uploaded files are real.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total projects" value={s.totalProjects} icon={<FolderKanban />} tone="primary" to="/projects" hint={`${d.projectsByStatus.find((x) => x.status === 'completed')?.count ?? 0} completed`} />
        <StatCard label="Active projects" value={s.activeProjects} icon={<Rocket />} tone="violet" to="/projects?status=in_progress" hint="In progress or testing" />
        <StatCard label="Hardware designs" value={s.hardwareDesigns} icon={<Cpu />} tone="info" to="/hardware" hint="Schematics and PCBs" />
        <StatCard label="Firmware builds" value={s.firmwareBuilds} icon={<Hammer />} tone="neutral" to="/firmware" hint={`${s.failedBuilds} failed`} />
        <StatCard label="Validation failures" value={s.validationFailures} icon={<AlertTriangle />} tone="danger" to="/validation" hint={`of ${s.validationRuns} validation runs`} />
        <StatCard label="Successful builds" value={s.successfulBuilds} icon={<CheckCircle2 />} tone="success" to="/firmware" hint={s.firmwareBuilds ? `${Math.round((s.successfulBuilds / s.firmwareBuilds) * 100)}% success rate` : undefined} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <BuildTrendChart data={d.buildTrend} />
        </div>
        <ValidationChart data={d.validationByType} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Project progress" description="Completion by project" actions={<Link to="/projects" className="text-xs font-medium text-primary hover:underline">All projects</Link>} />
          <CardBody>
            <ProjectProgressList items={d.projectProgress} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent activity" description="Across all projects" />
          <CardBody className="ef-scroll max-h-[340px] overflow-y-auto">
            <ActivityFeed items={d.activity} />
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Firmware build activity" actions={<Link to="/firmware" className="text-xs font-medium text-primary hover:underline">View all</Link>} />
          <ul className="divide-y divide-line">
            {d.recentBuilds.map((b) => (
              <li key={b._id}>
                <Link to={`/firmware/builds/${b._id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2/50">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">
                      {fwName(b)} <span className="font-mono text-fg-subtle">#{b.number}</span>
                    </span>
                    <span className="block text-[11px] text-fg-subtle">
                      v{b.version} · {b.board} · {timeAgo(b.createdAt)}
                    </span>
                  </span>
                  <StatusBadge meta={buildStatus[b.status]} pulse={b.status === 'running'} />
                </Link>
              </li>
            ))}
            {!d.recentBuilds.length && <li className="px-4 py-6 text-center text-[13px] text-fg-subtle">No builds yet</li>}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Validation events" actions={<Link to="/validation" className="text-xs font-medium text-primary hover:underline">View all</Link>} />
          <ul className="divide-y divide-line">
            {d.recentValidations.map((v) => (
              <li key={v._id}>
                <Link to={`/validation/${v._id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2/50">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">
                      {validationType[v.type].short} · {v.designName}
                    </span>
                    <span className="block text-[11px] text-fg-subtle">
                      {v.errorCount} errors · {v.warningCount} warnings · {formatDuration(v.durationMs)} · {timeAgo(v.createdAt)}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <StatusBadge meta={validationStatus[v.status]} pulse={v.status === 'running'} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-4 py-2">
            <EngineBadge engine="simulated" /> <span className="ml-1 text-[11px] text-fg-subtle">ERC/DRC results are simulated</span>
          </div>
        </Card>
        <Card>
          <CardHeader title="Recently updated designs" actions={<Link to="/hardware" className="text-xs font-medium text-primary hover:underline">View all</Link>} />
          <ul className="divide-y divide-line">
            {d.recentDesigns.map((x) => (
              <li key={x._id}>
                <Link to={`/hardware/${x._id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2/50">
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-[12px] font-medium">{x.name}</span>
                    <span className="block text-[11px] text-fg-subtle">
                      {fileType[x.fileType].label} · rev {x.currentRevision} · {x.project?.key} · {timeAgo(x.updatedAt)}
                    </span>
                  </span>
                  <StatusBadge meta={validationStatus[x.validationStatus]} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Recent projects" description="Most recently updated" actions={<Link to="/projects" className="text-xs font-medium text-primary hover:underline">Manage projects</Link>} />
        <ProjectsTable projects={d.recentProjects} showProgress={false} />
      </Card>
    </div>
  );
}
