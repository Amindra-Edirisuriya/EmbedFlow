import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bot, Check, Hand, SkipForward, X } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { pollWhile } from '@/hooks/usePolling';
import { errorMessage } from '@/lib/api';
import { qk } from '@/services/queryKeys';
import { testsService } from '@/services/tests.service';
import type { TestCaseResult, TestRun } from '@/types';
import { formatDateTime, formatDuration } from '@/utils/format';
import { caseStatus, runStatus, testCategory } from '@/utils/labels';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { Field, Input } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';
import { Notice } from '@/components/common/Notice';
import { PageHeader } from '@/components/common/PageHeader';
import { Segmented } from '@/components/common/Tabs';
import { ErrorState, LoadingState } from '@/components/common/States';
import { RunCounts } from '@/components/testing/RunsTable';

type Outcome = 'passed' | 'failed' | 'skipped';

function RecordDialog({ result, onClose, onSave, pending }: { result: TestCaseResult; onClose: () => void; onSave: (v: { status: Outcome; message: string }) => void; pending: boolean }) {
  const [status, setStatus] = useState<Outcome>(result.status === 'pending' ? 'passed' : (result.status as Outcome));
  const [message, setMessage] = useState(result.status === 'pending' ? '' : result.message);
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Record manual result"
      description={result.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={pending} onClick={() => onSave({ status, message: message.trim() })}>
            Save result
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Segmented<Outcome>
          label="Outcome"
          value={status}
          onChange={setStatus}
          options={[
            { id: 'passed', label: 'Passed' },
            { id: 'failed', label: 'Failed' },
            { id: 'skipped', label: 'Skipped' },
          ]}
        />
        <Field label="Observation" hint="Optional, e.g. measured 3.29 V at TP4">
          {(a) => <Input {...a} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} />}
        </Field>
      </div>
    </Modal>
  );
}

const statusTone = { passed: 'text-success bg-success-soft', failed: 'text-danger bg-danger-soft', pending: 'text-warning bg-warning-soft', skipped: 'text-fg-subtle bg-surface-2' };
const statusIcon = { passed: <Check className="size-3.5" />, failed: <X className="size-3.5" />, skipped: <SkipForward className="size-3.5" />, pending: <Hand className="size-3.5" /> };

export default function TestRunPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const [recording, setRecording] = useState<number | null>(null);
  const q = useQuery({ queryKey: qk.testRun(id), queryFn: () => testsService.run(id), refetchInterval: pollWhile<TestRun>((d) => d?.status === 'running', 1000) });
  const run = q.data;
  useBreadcrumbLabel(run ? `Run #${run.number}` : undefined);

  const running = run?.status === 'running';
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) qc.invalidateQueries({ queryKey: ['tests'] });
    wasRunning.current = running;
  }, [running, qc]);

  const record = useMutation({
    mutationFn: ({ index, body }: { index: number; body: { status: Outcome; message: string } }) => testsService.recordManual(id, index, body),
    onSuccess: (updated) => {
      qc.setQueryData(qk.testRun(id), (old: TestRun | undefined) => (old ? { ...old, ...updated, project: old.project } : updated));
      qc.invalidateQueries({ queryKey: ['tests', 'suites'] });
      qc.invalidateQueries({ queryKey: ['tests', 'stats'] });
      qc.invalidateQueries({ queryKey: ['tests', 'runs'] });
      toast.success('Result recorded');
      setRecording(null);
    },
    onError: (e) => toast.error('Could not record result', errorMessage(e)),
  });

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !run) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const results = run.results ?? [];
  const project = typeof run.project === 'string' ? null : run.project;
  const pendingManual = results.filter((r) => r.kind === 'manual' && r.status === 'pending').length;

  return (
    <>
      <Link to={`/testing/suites/${run.suite}`} className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> {run.suiteName}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            Run #{run.number} <span className="font-normal text-fg-muted">· {run.suiteName}</span> {run.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={`Run #${run.number} · ${run.suiteName}`}
        meta={
          <>
            <StatusBadge meta={runStatus[run.status]} pulse={running} />
            <EngineBadge engine="simulated" />
          </>
        }
      />

      {pendingManual > 0 && !running && (
        <Notice tone="warning" title={`${pendingManual} manual check${pendingManual === 1 ? '' : 's'} awaiting a result`} className="mb-4">
          Perform the bench check, then record the outcome below. The run is marked complete when no checks are pending.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Results" description={running ? 'Executing automated cases…' : <RunCounts run={run} />} />
          <ul className="divide-y divide-line">
            {results.map((r, i) => {
              const meta = caseStatus[r.status];
              return (
                <li key={i} className="flex items-start gap-3 px-4 py-3">
                  <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${statusTone[r.status]}`} aria-label={meta.label} title={meta.label}>
                    {statusIcon[r.status]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium">{r.name}</p>
                    {r.message && <p className={`mt-0.5 font-mono text-[11px] break-words ${r.status === 'failed' ? 'text-danger' : 'text-fg-subtle'}`}>{r.message}</p>}
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-fg-subtle">
                      {r.kind === 'manual' ? <Hand className="size-3" /> : <Bot className="size-3" />}
                      {r.kind === 'manual' ? 'Manual' : 'Automated'}
                      {r.durationMs > 0 && <> · {formatDuration(r.durationMs)}</>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge meta={meta} />
                    {r.kind === 'manual' && !running && (
                      <Button size="xs" variant={r.status === 'pending' ? 'primary' : 'ghost'} onClick={() => setRecording(i)}>
                        {r.status === 'pending' ? 'Record' : 'Edit'}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
            {!results.length && <li className="px-4 py-8 text-center text-sm text-fg-subtle">{running ? 'The simulated runner is executing the suite…' : 'No results recorded.'}</li>}
          </ul>
        </Card>
        <Card className="self-start">
          <CardHeader title="Run details" />
          <CardBody>
            <DescriptionList
              items={[
                { label: 'Category', value: testCategory[run.category] },
                { label: 'Project', value: project ? <Link to={`/projects/${project._id}`} className="hover:text-primary">{project.key} · {project.name}</Link> : '—' },
                { label: 'Triggered by', value: run.triggeredBy },
                { label: 'Started', value: formatDateTime(run.startedAt ?? run.createdAt) },
                { label: 'Duration', value: running ? 'In progress' : run.durationMs ? formatDuration(run.durationMs) : '—' },
                { label: 'Engine', value: 'Simulated runner' },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      {recording !== null && results[recording] && (
        <RecordDialog result={results[recording]} pending={record.isPending} onClose={() => setRecording(null)} onSave={(body) => record.mutate({ index: recording, body })} />
      )}
    </>
  );
}
