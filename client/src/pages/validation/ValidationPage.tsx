import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { designsService } from '@/services/designs.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { validationsService } from '@/services/validations.service';
import { VALIDATION_TYPES_LIST, type ValidationRun, type ValidationType } from './constants';
import { formatDuration, timeAgo } from '@/utils/format';
import { validationStatus, validationType } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { EngineBadge, StatusBadge } from '@/components/common/Badge';
import { Field, Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, QueryState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { ValidationChart } from '@/components/dashboard/ValidationChart';
import { applicableValidations } from '@/components/validation/applicable';
import { ValidationResult } from '@/components/validation/ValidationResult';

export default function ValidationPage() {
  const [params, setParams] = useSearchParams();
  const project = params.get('project') ?? '';
  const design = params.get('design') ?? '';
  const [type, setType] = useState<ValidationType | ''>('');
  const [runId, setRunId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();

  const setParam = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(updates).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const stats = useQuery({ queryKey: qk.validationStats(project || undefined), queryFn: () => validationsService.stats(project || undefined) });
  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }) });
  const designs = useQuery({ queryKey: qk.designs({ project }), queryFn: () => designsService.list({ project }), enabled: !!project });
  const historyFilters = { project: project || undefined, type: typeFilter || undefined, status: statusFilter || undefined, limit: 100 };
  const history = useQuery({ queryKey: qk.validations(historyFilters), queryFn: () => validationsService.list(historyFilters), refetchInterval: pollWhile<ValidationRun[]>((d) => !!d?.some((r) => r.status === 'running'), 2000) });
  const live = useQuery({
    queryKey: qk.validation(runId ?? 'none'),
    queryFn: () => validationsService.get(runId!),
    enabled: !!runId,
    refetchInterval: pollWhile<ValidationRun>((d) => d?.status === 'running', 1200),
  });

  const selectedDesign = designs.data?.find((d) => d._id === design);
  const allowed = selectedDesign ? applicableValidations(selectedDesign.fileType) : [];
  const effectiveType = type && allowed.includes(type) ? type : (allowed[0] ?? '');

  const run = useMutation({
    mutationFn: () => validationsService.run(design, effectiveType as ValidationType),
    onSuccess: (v) => {
      setRunId(v._id);
      qc.invalidateQueries({ queryKey: ['validations'] });
      toast.info(`${validationType[v.type].short} started`, v.designName);
    },
    onError: (e) => toast.error('Could not start validation', errorMessage(e)),
  });

  // When the live run finishes, refresh dependent data once.
  const [lastSettled, setLastSettled] = useState<string | null>(null);
  if (live.data && live.data.status !== 'running' && lastSettled !== live.data._id) {
    setLastSettled(live.data._id);
    qc.invalidateQueries({ queryKey: ['validations'] });
    qc.invalidateQueries({ queryKey: ['designs'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['notifications'] });
  }

  const s = stats.data;
  return (
    <>
      <PageHeader title="Hardware Validation" description="Run electrical rule checks, design rule checks and file integrity checks on hardware design files." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total validations" value={s?.total ?? '—'} icon={<ShieldCheck />} tone="primary" hint={s?.running ? `${s.running} running` : 'All check types'} />
        <StatCard label="Passed" value={s?.passed ?? '—'} icon={<CheckCircle2 />} tone="success" hint="No errors or warnings" />
        <StatCard label="Failed" value={s?.failed ?? '—'} icon={<XCircle />} tone="danger" hint="One or more errors" />
        <StatCard label="Warnings" value={s?.warnings ?? '—'} icon={<AlertTriangle />} tone="warning" hint="Passed with warnings" />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Validation controls" description="Select a project, a design file and the check to run" />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="Project">
                {(a) => (
                  <Select {...a} value={project} onChange={(e) => setParam({ project: e.target.value, design: '' })}>
                    <option value="">Select project…</option>
                    {projects.data?.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.key} · {p.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Hardware design" hint={project && designs.data?.length === 0 ? 'This project has no designs yet' : undefined}>
                {(a) => (
                  <Select {...a} value={design} disabled={!project} onChange={(e) => setParam({ design: e.target.value })}>
                    <option value="">{project ? 'Select design…' : 'Select a project first'}</option>
                    {designs.data?.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} (rev {d.currentRevision})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Validation type">
                {(a) => (
                  <Select {...a} value={effectiveType} disabled={!selectedDesign} onChange={(e) => setType(e.target.value as ValidationType)}>
                    {!selectedDesign && <option value="">Select a design first</option>}
                    {VALIDATION_TYPES_LIST.map((t) => (
                      <option key={t} value={t} disabled={!allowed.includes(t)}>
                        {validationType[t].label}
                        {!allowed.includes(t) && selectedDesign ? ' (not applicable)' : ''}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-fg-subtle">{effectiveType ? validationType[effectiveType].description : 'ERC runs on schematics, DRC on PCB layouts, integrity checks on any file.'}</p>
              <div className="flex items-center gap-2">
                {effectiveType && <EngineBadge engine={effectiveType === 'integrity' ? 'local' : 'simulated'} />}
                <Button variant="primary" icon={<Play />} disabled={!design || !effectiveType} loading={run.isPending} onClick={() => run.mutate()}>
                  Run validation
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
        {s && <ValidationChart data={s.byType} title="Results by check type" />}
      </div>

      {runId && live.data && (
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Latest run</h2>
            <Link to={`/validation/${runId}`} className="text-xs font-medium text-primary hover:underline">
              Open full report
            </Link>
          </div>
          <ValidationResult run={live.data} />
        </div>
      )}

      <Card>
        <CardHeader
          title="Validation history"
          actions={
            <>
              <Select aria-label="Filter history by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-8 w-36 text-xs">
                <option value="">All types</option>
                {VALIDATION_TYPES_LIST.map((t) => (
                  <option key={t} value={t}>
                    {validationType[t].short}
                  </option>
                ))}
              </Select>
              <Select aria-label="Filter history by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 w-36 text-xs">
                <option value="">All results</option>
                {(['passed', 'warnings', 'failed', 'running'] as const).map((st) => (
                  <option key={st} value={st}>
                    {validationStatus[st].label}
                  </option>
                ))}
              </Select>
            </>
          }
        />
        <QueryState query={history}>
          {(runs) =>
            runs.length ? (
              <Table minWidth={960}>
                <THead>
                  <Th>Design</Th>
                  <Th>Type</Th>
                  <Th>Engine</Th>
                  <Th>Result</Th>
                  <Th className="text-right">Errors</Th>
                  <Th className="text-right">Warnings</Th>
                  <Th className="text-right">Checks passed</Th>
                  <Th>Duration</Th>
                  <Th>When</Th>
                </THead>
                <tbody>
                  {runs.map((r) => (
                    <Tr key={r._id} interactive onClick={() => navigate(`/validation/${r._id}`)}>
                      <Td>
                        <span className="font-mono text-xs font-medium">{r.designName}</span>
                        <span className="ml-1.5 text-[11px] text-fg-subtle">rev {r.revision}</span>
                      </Td>
                      <Td className="font-medium">{validationType[r.type].short}</Td>
                      <Td>
                        <EngineBadge engine={r.engine} />
                      </Td>
                      <Td>
                        <StatusBadge meta={validationStatus[r.status]} pulse={r.status === 'running'} />
                      </Td>
                      <Td className={`text-right tabular-nums ${r.errorCount ? 'text-danger' : ''}`}>{r.errorCount}</Td>
                      <Td className={`text-right tabular-nums ${r.warningCount ? 'text-warning' : ''}`}>{r.warningCount}</Td>
                      <Td className="text-right tabular-nums">
                        {r.passedChecks}/{r.totalChecks}
                      </Td>
                      <Td className="text-fg-muted">{formatDuration(r.durationMs)}</Td>
                      <Td className="whitespace-nowrap text-fg-muted">{timeAgo(r.createdAt)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState icon={<ShieldCheck />} title="No validation runs" description="Run a check above to see results here." />
            )
          }
        </QueryState>
      </Card>
    </>
  );
}
