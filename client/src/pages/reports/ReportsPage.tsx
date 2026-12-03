import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Boxes, ClipboardCheck, Cpu, FileBarChart, FolderKanban, MoreHorizontal, ShieldCheck, Trash2, Workflow, Eye, Download } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { errorMessage, fieldErrors } from '@/lib/api';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { reportsService } from '@/services/reports.service';
import { REPORT_CATEGORIES, type Report, type ReportCategory } from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';
import { reportCategory } from '@/utils/labels';
import { cn } from '@/utils/cn';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Dropdown } from '@/components/common/Dropdown';
import { Field, Input, Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';

const ICONS: Record<ReportCategory, React.ReactNode> = {
  hardware_validation: <ShieldCheck />,
  firmware_builds: <Cpu />,
  project_progress: <FolderKanban />,
  bom: <Boxes />,
  testing: <ClipboardCheck />,
  cicd: <Workflow />,
};

export default function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const filter = params.get('category') ?? '';
  const [category, setCategory] = useState<ReportCategory>((REPORT_CATEGORIES as readonly string[]).includes(filter) ? (filter as ReportCategory) : 'hardware_validation');
  const [projectId, setProjectId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<Report | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }) });
  const history = useQuery({ queryKey: qk.reports(filter || undefined), queryFn: () => reportsService.list(filter || undefined) });

  const generate = useMutation({
    mutationFn: () => reportsService.generate({ category, projectId: projectId || undefined, from: from || undefined, to: to || undefined }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Report generated', `${r.title} · ${r.rows?.length ?? 0} rows`);
      navigate(`/reports/${r._id}`);
    },
    onError: (e) => {
      const f = fieldErrors(e);
      if (f.length) setErrors(Object.fromEntries(f.map((x) => [x.path, x.message])));
      else toast.error('Could not generate report', errorMessage(e));
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => reportsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Report deleted');
      setDeleting(null);
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (from && to && from > to) {
      setErrors({ to: 'End date must be on or after the start date' });
      return;
    }
    setErrors({});
    generate.mutate();
  };

  const download = async (r: Report, format: 'csv' | 'json') => {
    try {
      await reportsService.download(r._id, format);
    } catch (err) {
      toast.error('Download failed', errorMessage(err));
    }
  };

  const setFilter = (c: string) => {
    const next = new URLSearchParams(params);
    if (c) next.set('category', c);
    else next.delete('category');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader title="Reports" description="Generate tabular reports from your workspace data and export them as CSV or JSON." />

      <Card className="mb-4">
        <CardHeader title="Generate a report" icon={<FileBarChart />} />
        <CardBody>
          <div role="radiogroup" aria-label="Report type" className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {REPORT_CATEGORIES.map((c) => {
              const active = c === category;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCategory(c)}
                  className={cn(
                    'flex items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                    active ? 'border-primary bg-primary-soft/60' : 'border-line hover:border-line-strong hover:bg-surface-2/50',
                  )}
                >
                  <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md [&_svg]:size-4', active ? 'bg-primary text-white' : 'bg-surface-2 text-fg-muted')}>{ICONS[c]}</span>
                  <span>
                    <span className="block text-[13px] font-medium">{reportCategory[c].label}</span>
                    <span className="block text-xs text-fg-subtle">{reportCategory[c].description}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <form onSubmit={submit} noValidate className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
            <Field label="Project" error={errors.projectId}>
              {(a) => (
                <Select {...a} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  <option value="">All projects</option>
                  {projects.data?.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.key} · {p.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="From" error={errors.from}>
              {(a) => <Input {...a} type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />}
            </Field>
            <Field label="To" error={errors.to}>
              {(a) => <Input {...a} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />}
            </Field>
            <div className="sm:col-span-2 lg:col-span-1 lg:pt-[26px]">
              <Button variant="primary" type="submit" icon={<BarChart3 />} loading={generate.isPending} className="w-full lg:w-auto">
                Generate
              </Button>
            </div>
          </form>
          <p className="mt-2 text-xs text-fg-subtle">Leave dates empty to include all history. The project filter does not apply to CI/CD reports, which cover the whole workspace.</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Report history"
          actions={
            <Select aria-label="Filter history by type" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 w-48 text-xs">
              <option value="">All report types</option>
              {REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {reportCategory[c].label}
                </option>
              ))}
            </Select>
          }
        />
        {history.isLoading ? (
          <LoadingState />
        ) : history.isError ? (
          <ErrorState error={history.error} onRetry={() => history.refetch()} />
        ) : !history.data?.length ? (
          <EmptyState icon={<FileBarChart />} title="No reports yet" description="Choose a report type above and generate your first report." />
        ) : (
          <Table minWidth={820}>
            <THead>
              <Th>Report</Th>
              <Th>Project</Th>
              <Th>Period</Th>
              <Th>Generated</Th>
              <Th>By</Th>
              <Th className="w-12">
                <span className="sr-only">Actions</span>
              </Th>
            </THead>
            <tbody>
              {history.data.map((r) => (
                <Tr key={r._id} interactive onClick={() => navigate(`/reports/${r._id}`)}>
                  <Td>
                    <span className="flex items-center gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-fg-muted [&_svg]:size-3.5">{ICONS[r.category]}</span>
                      <span className="font-medium">{r.title}</span>
                    </span>
                  </Td>
                  <Td className="text-fg-muted">{r.projectName}</Td>
                  <Td className="whitespace-nowrap text-fg-muted">{r.from || r.to ? `${r.from ? formatDate(r.from) : '…'} – ${r.to ? formatDate(r.to) : 'now'}` : 'All time'}</Td>
                  <Td className="whitespace-nowrap text-fg-muted">{formatDateTime(r.createdAt)}</Td>
                  <Td className="text-fg-muted">{r.generatedBy}</Td>
                  <Td onClick={(e) => e.stopPropagation()}>
                    <Dropdown
                      label={`Actions for ${r.title}`}
                      items={[
                        { label: 'Preview', icon: <Eye />, onSelect: () => navigate(`/reports/${r._id}`) },
                        { label: 'Download CSV', icon: <Download />, onSelect: () => download(r, 'csv') },
                        { label: 'Download JSON', icon: <Download />, onSelect: () => download(r, 'json') },
                        { label: 'Delete', icon: <Trash2 />, danger: true, onSelect: () => setDeleting(r) },
                      ]}
                      trigger={({ toggle, open }) => (
                        <button onClick={toggle} aria-expanded={open} aria-label={`Actions for ${r.title}`} className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg">
                          <MoreHorizontal className="size-4" />
                        </button>
                      )}
                    />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <ConfirmDialog
        open={!!deleting}
        title="Delete report?"
        message={`${deleting?.title} generated ${deleting ? formatDateTime(deleting.createdAt) : ''} will be deleted. You can generate it again at any time.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
