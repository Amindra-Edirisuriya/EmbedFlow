import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity as Wave, ArrowLeft, Boxes, CalendarClock, Cpu, ExternalLink, FolderGit2, GitBranch, LayoutDashboard, ListChecks, Pencil, Plus, Settings, Trash2, History } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { errorMessage } from '@/lib/api';
import { bomService } from '@/services/bom.service';
import { designsService } from '@/services/designs.service';
import { firmwareService } from '@/services/firmware.service';
import { pipelinesService } from '@/services/pipelines.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { testsService } from '@/services/tests.service';
import { PROJECT_STATUSES, type ProjectDetail } from '@/types';
import { daysUntil, formatCurrency, formatDate, formatDuration, timeAgo } from '@/utils/format';
import { buildStatus, fileType, pipelineStatus, projectStatus, runStatus, testCategory, validationStatus } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { Field, Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { ProgressBar } from '@/components/common/Progress';
import { EmptyState, ErrorState, LoadingState, QueryState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { Tabs } from '@/components/common/Tabs';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { ProjectFormModal } from '@/components/projects/ProjectFormModal';

type TabId = 'overview' | 'hardware' | 'firmware' | 'components' | 'testing' | 'cicd' | 'activity' | 'settings';

export default function ProjectWorkspacePage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') ?? 'overview') as TabId;
  const query = useQuery({ queryKey: qk.project(id), queryFn: () => projectsService.get(id) });
  useBreadcrumbLabel(query.data?.name);

  if (query.isLoading) return <LoadingState />;
  if (query.isError || !query.data)
    return (
      <>
        <Link to="/projects" className="mb-4 inline-flex items-center gap-1 text-[13px] text-fg-muted hover:text-fg">
          <ArrowLeft className="size-4" /> Back to projects
        </Link>
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </>
    );
  const p = query.data;
  const c = p.counts;
  const tabs = [
    { id: 'overview' as const, label: 'Overview', icon: <LayoutDashboard /> },
    { id: 'hardware' as const, label: 'Hardware', icon: <Cpu />, count: c.designs },
    { id: 'firmware' as const, label: 'Firmware', icon: <Wave />, count: c.firmware },
    { id: 'components' as const, label: 'Components', icon: <Boxes />, count: c.bomItems },
    { id: 'testing' as const, label: 'Testing', icon: <ListChecks />, count: c.suites },
    { id: 'cicd' as const, label: 'CI/CD', icon: <GitBranch />, count: c.pipelines },
    { id: 'activity' as const, label: 'Activity', icon: <History /> },
    { id: 'settings' as const, label: 'Settings', icon: <Settings /> },
  ];

  return (
    <>
      <PageHeader
        title={p.name}
        meta={
          <>
            <span className="rounded border border-line bg-surface-2 px-1.5 font-mono text-[11px] text-fg-muted">{p.key}</span>
            <StatusBadge meta={projectStatus[p.status]} />
            {p.isDemo && <DemoBadge />}
          </>
        }
        description={p.description}
        actions={
          <Button icon={<Pencil />} onClick={() => setParams({ tab: 'settings' })}>
            Manage
          </Button>
        }
      />
      <Tabs items={tabs} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} className="mb-5" />
      <div role="tabpanel">
        {tab === 'overview' && <OverviewTab p={p} />}
        {tab === 'hardware' && <HardwareTab id={id} />}
        {tab === 'firmware' && <FirmwareTab id={id} />}
        {tab === 'components' && <ComponentsTab id={id} />}
        {tab === 'testing' && <TestingTab id={id} />}
        {tab === 'cicd' && <CicdTab id={id} />}
        {tab === 'activity' && <ActivityTab id={id} />}
        {tab === 'settings' && <SettingsTab p={p} />}
      </div>
    </>
  );
}

function SectionCard({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} description={description} actions={action} />
      {children}
    </Card>
  );
}

function OverviewTab({ p }: { p: ProjectDetail }) {
  const activity = useQuery({ queryKey: qk.projectActivity(p._id), queryFn: () => projectsService.activity(p._id) });
  const daysLeft = daysUntil(p.targetDate);
  const counts = [
    { label: 'Hardware designs', value: p.counts.designs, tab: 'hardware' },
    { label: 'Validation runs', value: p.counts.validations, link: `/validation?project=${p._id}` },
    { label: 'BOM line items', value: p.counts.bomItems, tab: 'components' },
    { label: 'Firmware projects', value: p.counts.firmware, tab: 'firmware' },
    { label: 'Firmware builds', value: p.counts.builds, tab: 'firmware' },
    { label: 'Test suites', value: p.counts.suites, tab: 'testing' },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        <Card>
          <CardHeader title="Project details" />
          <CardBody>
            <div className="mb-5">
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <span className="text-fg-muted">Overall progress</span>
                <span className="font-semibold tabular-nums">{p.progress}%</span>
              </div>
              <ProgressBar value={p.progress} tone={p.progress >= 100 ? 'success' : 'primary'} />
            </div>
            <DescriptionList
              items={[
                { label: 'Category', value: p.category },
                { label: 'Hardware platform', value: p.hardwarePlatform },
                { label: 'Microcontroller', value: <span className="font-mono">{p.microcontroller}</span> },
                { label: 'Status', value: projectStatus[p.status].label },
                { label: 'Start date', value: formatDate(p.startDate) },
                {
                  label: 'Target date',
                  value: p.targetDate ? (
                    <span className={daysLeft !== null && daysLeft < 0 && p.status !== 'completed' ? 'text-danger' : ''}>
                      {formatDate(p.targetDate)}
                      {daysLeft !== null && p.status !== 'completed' && <span className="text-fg-subtle"> · {daysLeft >= 0 ? `${daysLeft} days left` : `${-daysLeft} days overdue`}</span>}
                    </span>
                  ) : null,
                },
                {
                  label: 'Repository',
                  value: p.repositoryUrl ? (
                    <a href={p.repositoryUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      {p.repositoryUrl.replace(/^https?:\/\//, '')} <ExternalLink className="size-3" />
                    </a>
                  ) : null,
                },
                { label: 'Created', value: formatDate(p.createdAt) },
              ]}
            />
          </CardBody>
        </Card>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {counts.map((x) => {
            const inner = (
              <>
                <p className="text-xs text-fg-muted">{x.label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{x.value}</p>
              </>
            );
            return x.link ? (
              <Link key={x.label} to={x.link} className="rounded-lg border border-line bg-surface p-3.5 hover:border-line-strong">
                {inner}
              </Link>
            ) : (
              <Link key={x.label} to={`?tab=${x.tab}`} replace className="rounded-lg border border-line bg-surface p-3.5 hover:border-line-strong">
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
      <Card>
        <CardHeader title="Recent activity" actions={<Link to="?tab=activity" replace className="text-xs font-medium text-primary hover:underline">View all</Link>} />
        <CardBody>
          <QueryState query={activity}>{(items) => <ActivityFeed items={items.slice(0, 8)} />}</QueryState>
        </CardBody>
      </Card>
    </div>
  );
}

function HardwareTab({ id }: { id: string }) {
  const query = useQuery({ queryKey: qk.designs({ project: id }), queryFn: () => designsService.list({ project: id }) });
  return (
    <SectionCard
      title="Hardware designs"
      description="Schematics, PCB layouts and supporting documents for this project"
      action={
        <Link to={`/hardware?project=${id}&upload=1`}>
          <Button variant="primary" icon={<Plus />}>
            Upload design
          </Button>
        </Link>
      }
    >
      <QueryState query={query}>
        {(designs) =>
          designs.length ? (
            <Table>
              <THead>
                <Th>File</Th>
                <Th>Type</Th>
                <Th>Revision</Th>
                <Th>Validation</Th>
                <Th>Updated</Th>
              </THead>
              <tbody>
                {designs.map((d) => (
                  <Tr key={d._id}>
                    <Td>
                      <Link to={`/hardware/${d._id}`} className="font-mono text-[12px] font-medium hover:text-primary">
                        {d.name}
                      </Link>
                    </Td>
                    <Td className="text-fg-muted">{fileType[d.fileType].label}</Td>
                    <Td className="font-mono">{d.currentRevision}</Td>
                    <Td>
                      <StatusBadge meta={validationStatus[d.validationStatus]} />
                    </Td>
                    <Td className="text-fg-muted">{timeAgo(d.updatedAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState icon={<Cpu />} title="No designs uploaded" description="Upload KiCad schematics, PCB layouts, PDFs or BOM exports." />
          )
        }
      </QueryState>
    </SectionCard>
  );
}

function FirmwareTab({ id }: { id: string }) {
  const fw = useQuery({ queryKey: qk.firmwareList(id), queryFn: () => firmwareService.list(id) });
  const builds = useQuery({ queryKey: qk.builds({ project: id, limit: 10 }), queryFn: () => firmwareService.builds({ project: id, limit: 10 }) });
  return (
    <div className="space-y-4">
      <SectionCard
        title="Firmware projects"
        action={
          <Link to={`/firmware?project=${id}&new=1`}>
            <Button variant="primary" icon={<Plus />}>
              Add firmware
            </Button>
          </Link>
        }
      >
        <QueryState query={fw}>
          {(list) =>
            list.length ? (
              <Table>
                <THead>
                  <Th>Name</Th>
                  <Th>Board</Th>
                  <Th>Framework</Th>
                  <Th>Branch</Th>
                  <Th>Version</Th>
                  <Th>Last build</Th>
                </THead>
                <tbody>
                  {list.map((f) => (
                    <Tr key={f._id}>
                      <Td>
                        <Link to={`/firmware/${f._id}`} className="font-medium hover:text-primary">
                          {f.name}
                        </Link>
                      </Td>
                      <Td className="font-mono text-xs">{f.board}</Td>
                      <Td className="text-fg-muted">{f.framework}</Td>
                      <Td className="font-mono text-xs">{f.branch}</Td>
                      <Td className="font-mono text-xs">v{f.currentVersion}</Td>
                      <Td>
                        <StatusBadge meta={buildStatus[f.lastBuildStatus]} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState icon={<Wave />} title="No firmware linked" description="Link a firmware repository and target board to start building." />
            )
          }
        </QueryState>
      </SectionCard>
      <SectionCard title="Recent builds">
        <QueryState query={builds}>
          {(list) =>
            list.length ? (
              <Table>
                <THead>
                  <Th>Build</Th>
                  <Th>Version</Th>
                  <Th>Commit</Th>
                  <Th>Status</Th>
                  <Th>Duration</Th>
                  <Th>Started</Th>
                </THead>
                <tbody>
                  {list.map((b) => (
                    <Tr key={b._id}>
                      <Td>
                        <Link to={`/firmware/builds/${b._id}`} className="font-medium hover:text-primary">
                          {typeof b.firmware === 'object' ? b.firmware.name : ''} #{b.number}
                        </Link>
                      </Td>
                      <Td className="font-mono text-xs">v{b.version}</Td>
                      <Td className="font-mono text-xs">{b.commit}</Td>
                      <Td>
                        <StatusBadge meta={buildStatus[b.status]} pulse={b.status === 'running'} />
                      </Td>
                      <Td className="text-fg-muted">{formatDuration(b.durationMs)}</Td>
                      <Td className="text-fg-muted">{timeAgo(b.createdAt)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No builds yet" />
            )
          }
        </QueryState>
      </SectionCard>
    </div>
  );
}

function ComponentsTab({ id }: { id: string }) {
  const query = useQuery({ queryKey: qk.bom(id), queryFn: () => bomService.get(id) });
  return (
    <SectionCard
      title="Bill of materials"
      description="Components used by this project"
      action={
        <Link to={`/bom?project=${id}`}>
          <Button icon={<Pencil />}>Edit BOM</Button>
        </Link>
      }
    >
      <QueryState query={query}>
        {(bom) => (
          <>
            <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-4">
              {[
                ['Line items', bom.summary.lineItems],
                ['Total parts', bom.summary.totalQuantity],
                ['Manufacturers', bom.summary.uniqueManufacturers],
                ['Est. cost / unit', formatCurrency(bom.summary.estimatedCost)],
              ].map(([l, v]) => (
                <div key={l} className="bg-surface px-4 py-3">
                  <p className="text-xs text-fg-subtle">{l}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums">{v}</p>
                </div>
              ))}
            </div>
            {bom.items.length ? (
              <Table>
                <THead>
                  <Th>Reference</Th>
                  <Th>Component</Th>
                  <Th>Part number</Th>
                  <Th>Package</Th>
                  <Th className="text-right">Qty</Th>
                </THead>
                <tbody>
                  {bom.items.map((i) => (
                    <Tr key={i._id}>
                      <Td className="max-w-56 truncate font-mono text-xs">{i.reference}</Td>
                      <Td>{i.name}</Td>
                      <Td className="font-mono text-xs">{i.partNumber}</Td>
                      <Td className="text-fg-muted">{i.package}</Td>
                      <Td className="text-right tabular-nums">{i.quantity}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState icon={<Boxes />} title="BOM is empty" description="Add components from the library to build this project's BOM." />
            )}
          </>
        )}
      </QueryState>
    </SectionCard>
  );
}

function TestingTab({ id }: { id: string }) {
  const query = useQuery({ queryKey: qk.suites({ project: id }), queryFn: () => testsService.suites({ project: id }) });
  return (
    <SectionCard
      title="Test suites"
      action={
        <Link to={`/testing?project=${id}&new=1`}>
          <Button variant="primary" icon={<Plus />}>
            New suite
          </Button>
        </Link>
      }
    >
      <QueryState query={query}>
        {(suites) =>
          suites.length ? (
            <Table>
              <THead>
                <Th>Suite</Th>
                <Th>Category</Th>
                <Th className="text-right">Cases</Th>
                <Th>Last result</Th>
                <Th>Last run</Th>
              </THead>
              <tbody>
                {suites.map((s) => (
                  <Tr key={s._id}>
                    <Td>
                      <Link to={`/testing/suites/${s._id}`} className="font-medium hover:text-primary">
                        {s.name}
                      </Link>
                    </Td>
                    <Td className="text-fg-muted">{testCategory[s.category]}</Td>
                    <Td className="text-right tabular-nums">{s.cases.length}</Td>
                    <Td>
                      <StatusBadge meta={runStatus[s.lastStatus]} />
                    </Td>
                    <Td className="text-fg-muted">{timeAgo(s.lastRunAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState icon={<ListChecks />} title="No test suites" />
          )
        }
      </QueryState>
    </SectionCard>
  );
}

function CicdTab({ id }: { id: string }) {
  const query = useQuery({ queryKey: qk.pipelines, queryFn: pipelinesService.list, select: (list) => list.filter((x) => x.project?._id === id) });
  return (
    <SectionCard title="Pipelines" description="CI/CD pipelines linked to this project (demo mode)" action={<Link to="/pipelines"><Button icon={<FolderGit2 />}>All pipelines</Button></Link>}>
      <QueryState query={query}>
        {(list) =>
          list.length ? (
            <Table>
              <THead>
                <Th>Pipeline</Th>
                <Th>Branch</Th>
                <Th>Last status</Th>
                <Th className="text-right">Runs</Th>
                <Th>Last run</Th>
              </THead>
              <tbody>
                {list.map((x) => (
                  <Tr key={x._id}>
                    <Td>
                      <Link to={`/pipelines/${x._id}`} className="font-medium hover:text-primary">
                        {x.name}
                      </Link>
                    </Td>
                    <Td className="font-mono text-xs">{x.branch}</Td>
                    <Td>
                      <StatusBadge meta={pipelineStatus[x.lastStatus]} />
                    </Td>
                    <Td className="text-right tabular-nums">{x.stats.total}</Td>
                    <Td className="text-fg-muted">{timeAgo(x.lastRunAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState icon={<GitBranch />} title="No pipelines linked to this project" />
          )
        }
      </QueryState>
    </SectionCard>
  );
}

function ActivityTab({ id }: { id: string }) {
  const query = useQuery({ queryKey: qk.projectActivity(id), queryFn: () => projectsService.activity(id) });
  return (
    <SectionCard title="Activity" description="Everything that happened in this project">
      <CardBody>
        <QueryState query={query}>{(items) => <ActivityFeed items={items} />}</QueryState>
      </CardBody>
    </SectionCard>
  );
}

function SettingsTab({ p }: { p: ProjectDetail }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['project', p._id] });
    qc.invalidateQueries({ queryKey: ['projects'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const update = useMutation({
    mutationFn: (body: Parameters<typeof projectsService.update>[1]) => projectsService.update(p._id, body),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Project updated');
    },
    onError: (e) => toast.error('Update failed', errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => projectsService.remove(p._id),
    onSuccess: () => {
      invalidate();
      toast.success('Project deleted', p.name);
      navigate('/projects', { replace: true });
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });
  const [progress, setProgress] = useState(p.progress);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Status & progress" description="Quick updates are recorded in the activity log" />
        <CardBody className="space-y-4">
          <Field label="Status">
            {(a) => (
              <Select {...a} value={p.status} disabled={update.isPending} onChange={(e) => update.mutate({ status: e.target.value as ProjectDetail['status'] })}>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {projectStatus[s].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={`Progress: ${progress}%`}>
            {(a) => (
              <input
                {...a}
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                onPointerUp={() => progress !== p.progress && update.mutate({ progress })}
                onKeyUp={() => progress !== p.progress && update.mutate({ progress })}
                className="w-full accent-[var(--ef-primary)]"
              />
            )}
          </Field>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Project metadata" description="Name, description, platform, schedule and repository" />
        <CardBody>
          <DescriptionList items={[{ label: 'Name', value: p.name }, { label: 'Platform', value: `${p.hardwarePlatform} · ${p.microcontroller}` }, { label: 'Schedule', value: `${formatDate(p.startDate)} → ${formatDate(p.targetDate)}` }, { label: 'Category', value: p.category }]} />
          <Button className="mt-4" icon={<Pencil />} onClick={() => setEditing(true)}>
            Edit details
          </Button>
        </CardBody>
      </Card>
      <Card className="border-danger/30 lg:col-span-2">
        <CardHeader title="Danger zone" icon={<CalendarClock />} />
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-fg-muted">Deleting a project permanently removes its designs, uploaded files, validations, BOM, firmware builds, tests and activity.</p>
          <Button variant="danger" icon={<Trash2 />} onClick={() => setConfirm(true)}>
            Delete project
          </Button>
        </CardBody>
      </Card>
      <ProjectFormModal open={editing} onClose={() => setEditing(false)} project={p} />
      <ConfirmDialog open={confirm} title="Delete project?" message={`"${p.name}" and everything in it will be permanently deleted.`} loading={remove.isPending} onConfirm={() => remove.mutate()} onClose={() => setConfirm(false)} />
    </div>
  );
}
