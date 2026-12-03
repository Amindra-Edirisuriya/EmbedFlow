import { useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Info, Wrench } from 'lucide-react';
import type { IssueSeverity, ValidationRun } from '@/types';
import { cn } from '@/utils/cn';
import { formatDateTime, formatDuration } from '@/utils/format';
import { validationStatus, validationType } from '@/utils/labels';
import { Badge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { Card, CardHeader } from '@/components/common/Card';
import { Notice } from '@/components/common/Notice';
import { Segmented } from '@/components/common/Tabs';
import { Spinner } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';

const SEV: Record<IssueSeverity, { label: string; tone: 'danger' | 'warning' | 'success'; icon: typeof AlertCircle }> = {
  error: { label: 'Error', tone: 'danger', icon: AlertCircle },
  warning: { label: 'Warning', tone: 'warning', icon: AlertTriangle },
  info: { label: 'Pass', tone: 'success', icon: CheckCircle2 },
};

export function SeverityBadge({ severity }: { severity: IssueSeverity }) {
  const s = SEV[severity];
  return (
    <Badge tone={s.tone} className="gap-1">
      <s.icon className="size-3" />
      {s.label}
    </Badge>
  );
}

function Metric({ label, value, tone, icon }: { label: string; value: React.ReactNode; tone?: string; icon: React.ReactNode }) {
  return (
    <div className="bg-surface px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs text-fg-subtle [&_svg]:size-3.5">
        {icon}
        {label}
      </p>
      <p className={cn('mt-1 text-xl font-semibold tabular-nums', tone)}>{value}</p>
    </div>
  );
}

export function ValidationResult({ run }: { run: ValidationRun }) {
  const [filter, setFilter] = useState<'all' | IssueSeverity>('all');
  const running = run.status === 'running';
  const issues = run.issues ?? [];
  const shown = filter === 'all' ? issues : issues.filter((i) => i.severity === filter);

  return (
    <div className="space-y-4">
      {run.engine === 'simulated' ? (
        <Notice tone="simulated" title="Simulated result">
          This {validationType[run.type].short} was produced by the EmbedFlow rule simulator, not by KiCad. Real ERC/DRC will run through the planned <code className="font-mono">kicad-cli</code> worker integration.
        </Notice>
      ) : (
        <Notice tone="info" title="Real check">
          The file integrity check ran on the server against the stored file: checksum, extension and file structure.
        </Notice>
      )}
      <Card>
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {validationType[run.type].label}
              <StatusBadge meta={validationStatus[run.status]} pulse={running} />
              <EngineBadge engine={run.engine} />
            </span>
          }
          description={`${run.designName} · revision ${run.revision} · started ${formatDateTime(run.startedAt)}`}
        />
        {running ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted" role="status">
            <Spinner /> Running {validationType[run.type].short}…
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
            <Metric label="Errors" value={run.errorCount} tone={run.errorCount ? 'text-danger' : undefined} icon={<AlertCircle />} />
            <Metric label="Warnings" value={run.warningCount} tone={run.warningCount ? 'text-warning' : undefined} icon={<AlertTriangle />} />
            <Metric label="Passed checks" value={`${run.passedChecks}/${run.totalChecks}`} icon={<CheckCircle2 />} />
            <Metric label="Failed checks" value={run.failedChecks} icon={<Info />} />
            <Metric label="Execution time" value={formatDuration(run.durationMs)} icon={<Clock />} />
            <Metric label="Tool version" value={<span className="block truncate text-[12px] font-medium" title={run.toolVersion}>{run.toolVersion}</span>} icon={<Wrench />} />
          </div>
        )}
      </Card>

      {!running && (
        <Card>
          <CardHeader
            title="Detailed results"
            description={`${issues.length} ${run.type === 'integrity' ? 'checks' : 'findings'}`}
            actions={
              <Segmented
                label="Filter by severity"
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'all', label: `All (${issues.length})` },
                  { id: 'error', label: `Errors (${run.errorCount})` },
                  { id: 'warning', label: `Warnings (${run.warningCount})` },
                  ...(run.type === 'integrity' ? [{ id: 'info' as const, label: 'Passed' }] : []),
                ]}
              />
            }
          />
          {shown.length ? (
            <Table minWidth={860}>
              <THead>
                <Th>Severity</Th>
                <Th>Rule</Th>
                <Th>Description</Th>
                <Th>File</Th>
                <Th>Location</Th>
                <Th>Status</Th>
              </THead>
              <tbody>
                {shown.map((i, idx) => (
                  <Tr key={idx}>
                    <Td>
                      <SeverityBadge severity={i.severity} />
                    </Td>
                    <Td className="font-mono text-xs">{i.rule}</Td>
                    <Td className="max-w-md">{i.description}</Td>
                    <Td className="font-mono text-xs text-fg-muted">{i.file}</Td>
                    <Td className="font-mono text-xs whitespace-nowrap text-fg-muted">{i.location || '—'}</Td>
                    <Td>
                      <Badge tone={i.status === 'passed' ? 'success' : i.status === 'ignored' ? 'neutral' : i.severity === 'error' ? 'danger' : 'warning'}>{i.status === 'open' ? 'Open' : i.status === 'passed' ? 'Passed' : 'Ignored'}</Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-[13px] text-fg-muted">
              <CheckCircle2 className="size-6 text-success" />
              {issues.length ? 'No findings for this filter' : `All ${run.totalChecks} checks passed`}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
