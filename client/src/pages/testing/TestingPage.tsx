import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDashed, FlaskConical, ListChecks, Play, Plus, XCircle } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { testsService } from '@/services/tests.service';
import { TEST_CATEGORIES, type TestRun, type TestSuite } from '@/types';
import { timeAgo } from '@/utils/format';
import { runStatus, testCategory } from '@/utils/labels';
import { cn } from '@/utils/cn';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { FilterBar } from '@/components/common/FilterBar';
import { Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { RunsTable } from '@/components/testing/RunsTable';
import { SuiteFormModal } from '@/components/testing/SuiteFormModal';
import { TestCategoryChart } from '@/components/testing/TestCategoryChart';

function RunButton({ suite }: { suite: TestSuite }) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const run = useMutation({
    mutationFn: () => testsService.runSuite(suite._id),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      toast.info(`Run #${r.number} started`, `${suite.name} (simulated runner)`);
      navigate(`/testing/runs/${r._id}`);
    },
    onError: (e) => toast.error('Could not start run', errorMessage(e)),
  });
  const running = suite.lastStatus === 'running';
  return (
    <Button size="xs" icon={<Play />} loading={run.isPending} disabled={running} onClick={() => run.mutate()}>
      {running ? 'Running…' : 'Run'}
    </Button>
  );
}

export default function TestingPage() {
  const [params, setParams] = useSearchParams();
  const project = params.get('project') ?? '';
  const category = params.get('category') ?? '';
  const creating = params.get('new') === '1';
  const navigate = useNavigate();

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }) });
  const stats = useQuery({ queryKey: qk.testStats(project || undefined), queryFn: () => testsService.stats(project || undefined) });
  const suiteFilters = { project: project || undefined, category: category || undefined };
  const suites = useQuery({
    queryKey: qk.suites(suiteFilters),
    queryFn: () => testsService.suites(suiteFilters),
    refetchInterval: pollWhile<TestSuite[]>((d) => !!d?.some((s) => s.lastStatus === 'running'), 1500),
  });
  const runFilters = { ...suiteFilters, limit: 10 };
  const runs = useQuery({
    queryKey: qk.testRuns(runFilters),
    queryFn: () => testsService.runs(runFilters),
    refetchInterval: pollWhile<TestRun[]>((d) => !!d?.some((r) => r.status === 'running'), 1500),
  });

  const s = stats.data;
  const passRate = s && s.total ? Math.round((s.passed / s.total) * 100) : null;

  return (
    <>
      <PageHeader
        title="Testing"
        description="Unit, integration, firmware build and hardware validation suites, plus manual bench checks with recorded outcomes."
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setParam('new', '1')}>
            New suite
          </Button>
        }
      />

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

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Test cases" value={s?.total ?? '—'} icon={<ListChecks />} tone="primary" hint={s ? `${s.suites} suites · latest runs` : undefined} />
        <StatCard label="Passed" value={s?.passed ?? '—'} icon={<CheckCircle2 />} tone="success" hint={passRate !== null ? `${passRate}% pass rate` : undefined} />
        <StatCard label="Failed" value={s?.failed ?? '—'} icon={<XCircle />} tone="danger" />
        <StatCard label="Pending" value={s?.pending ?? '—'} icon={<CircleDashed />} tone="warning" hint="Awaiting manual verification" />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-2">{s ? <TestCategoryChart data={s.byCategory} /> : <Card className="h-full"><LoadingState /></Card>}</div>

        <Card className="xl:col-span-3">
          <CardHeader title="Test suites" />
          <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5" role="tablist" aria-label="Test categories">
            {['', ...TEST_CATEGORIES].map((c) => (
              <button
                key={c || 'all'}
                role="tab"
                aria-selected={category === c}
                onClick={() => setParam('category', c)}
                className={cn('shrink-0 rounded-md px-2.5 py-1 text-xs', category === c ? 'bg-primary-soft text-primary' : 'text-fg-muted hover:bg-surface-2 hover:text-fg')}
              >
                {c ? testCategory[c as (typeof TEST_CATEGORIES)[number]] : 'All'}
              </button>
            ))}
          </div>
          {suites.isLoading ? (
            <LoadingState />
          ) : suites.isError ? (
            <ErrorState error={suites.error} onRetry={() => suites.refetch()} />
          ) : !suites.data?.length ? (
            <EmptyState
              icon={<FlaskConical />}
              title="No test suites"
              description={category ? 'No suites in this category.' : 'Create a suite of automated and manual test cases.'}
              action={
                <Button variant="primary" icon={<Plus />} onClick={() => setParam('new', '1')}>
                  New suite
                </Button>
              }
            />
          ) : (
            <Table minWidth={680}>
              <THead>
                <Th>Suite</Th>
                <Th>Category</Th>
                <Th className="text-right">Cases</Th>
                <Th>Last result</Th>
                <Th className="w-24">
                  <span className="sr-only">Run</span>
                </Th>
              </THead>
              <tbody>
                {suites.data.map((st) => (
                  <Tr key={st._id} interactive onClick={() => navigate(`/testing/suites/${st._id}`)}>
                    <Td>
                      <Link to={`/testing/suites/${st._id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 font-medium hover:text-primary">
                        {st.name} {st.isDemo && <DemoBadge />}
                      </Link>
                      <p className="font-mono text-[11px] text-fg-subtle">{st.project.key}</p>
                    </Td>
                    <Td className="text-fg-muted">{testCategory[st.category]}</Td>
                    <Td className="text-right tabular-nums">{st.cases.length}</Td>
                    <Td>
                      <div className="flex flex-col items-start gap-0.5">
                        <StatusBadge meta={runStatus[st.lastStatus]} pulse={st.lastStatus === 'running'} />
                        {st.lastRunAt && <span className="text-[11px] text-fg-subtle">{timeAgo(st.lastRunAt)}</span>}
                      </div>
                    </Td>
                    <Td onClick={(e) => e.stopPropagation()}>
                      <RunButton suite={st} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Recent test runs" description="Executed by the simulated runner; results are demo data, not real hardware measurements." />
        {runs.isLoading ? <LoadingState /> : runs.isError ? <ErrorState error={runs.error} onRetry={() => runs.refetch()} /> : !runs.data?.length ? <EmptyState title="No runs yet" /> : <RunsTable runs={runs.data} />}
      </Card>

      <SuiteFormModal open={creating} onClose={() => setParam('new', '')} defaultProject={project} />
    </>
  );
}
