import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bot, Hand, Play, Trash2 } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { qk } from '@/services/queryKeys';
import { testsService } from '@/services/tests.service';
import type { TestSuiteDetail } from '@/types';
import { formatDate } from '@/utils/format';
import { runStatus, testCategory } from '@/utils/labels';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { RunsTable } from '@/components/testing/RunsTable';

export default function SuiteDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const q = useQuery({ queryKey: qk.suite(id), queryFn: () => testsService.suite(id), refetchInterval: pollWhile<TestSuiteDetail>((d) => d?.lastStatus === 'running', 1500) });
  const suite = q.data;
  useBreadcrumbLabel(suite?.name);

  const run = useMutation({
    mutationFn: () => testsService.runSuite(id),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      toast.info(`Run #${r.number} started`, 'Simulated runner');
      navigate(`/testing/runs/${r._id}`);
    },
    onError: (e) => toast.error('Could not start run', errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => testsService.removeSuite(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      toast.success('Suite deleted', suite?.name);
      navigate('/testing', { replace: true });
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !suite) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const manual = suite.cases.filter((c) => c.kind === 'manual').length;
  const running = suite.lastStatus === 'running';

  return (
    <>
      <Link to="/testing" className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> Testing
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {suite.name} {suite.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={suite.name}
        description={suite.description || undefined}
        meta={
          <>
            <StatusBadge meta={runStatus[suite.lastStatus]} pulse={running} />
            <EngineBadge engine="simulated" />
          </>
        }
        actions={
          <>
            <Button variant="danger" icon={<Trash2 />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
            <Button variant="primary" icon={<Play />} loading={run.isPending} disabled={running} onClick={() => run.mutate()}>
              {running ? 'Running…' : 'Run suite'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Run history" />
            {suite.runs.length ? <RunsTable runs={suite.runs} showSuite={false} /> : <EmptyState icon={<Play />} title="Never run" description="Run the suite to record results." />}
          </Card>
          <Card>
            <CardHeader title={`Test cases (${suite.cases.length})`} description={`${suite.cases.length - manual} automated · ${manual} manual`} />
            <ol className="divide-y divide-line">
              {suite.cases.map((c, i) => (
                <li key={i} className="flex items-start gap-3 px-4 py-2.5">
                  <span className="mt-0.5 w-5 shrink-0 text-right font-mono text-[11px] text-fg-subtle">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px]">{c.name}</span>
                    {c.description && <span className="block text-xs text-fg-subtle">{c.description}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-[11px] text-fg-muted">
                    {c.kind === 'manual' ? <Hand className="size-3.5" /> : <Bot className="size-3.5" />}
                    {c.kind === 'manual' ? 'Manual' : 'Automated'}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <Card className="self-start">
          <CardHeader title="Suite" />
          <CardBody>
            <DescriptionList
              items={[
                { label: 'Project', value: <Link to={`/projects/${suite.project._id}`} className="hover:text-primary">{suite.project.key} · {suite.project.name}</Link> },
                { label: 'Category', value: testCategory[suite.category] },
                { label: 'Total runs', value: suite.runs.length },
                { label: 'Created', value: formatDate(suite.createdAt) },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete test suite?"
        message={`${suite.name} and its ${suite.runs.length} runs will be permanently deleted.`}
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setDeleting(false)}
      />
    </>
  );
}
