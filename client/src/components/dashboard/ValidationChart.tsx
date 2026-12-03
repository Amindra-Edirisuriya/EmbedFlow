import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ValidationType } from '@/types';
import { validationType } from '@/utils/labels';
import { ChartCard, ChartTooltip, type SeriesDef } from './ChartParts';
import { axisProps, OUTCOME_SERIES } from './chartTheme';

const SERIES: SeriesDef[] = [
  { key: 'passed', label: 'Passed', color: OUTCOME_SERIES.pass.color },
  { key: 'warnings', label: 'Warnings', color: OUTCOME_SERIES.warn.color },
  { key: 'failed', label: 'Failed', color: OUTCOME_SERIES.fail.color },
];

export function ValidationChart({ data, title = 'Hardware validation results', action }: { data: { type: ValidationType; passed: number; warnings: number; failed: number }[]; title?: string; action?: React.ReactNode }) {
  const rows = useMemo(() => data.map((d) => ({ ...d, name: validationType[d.type].short })), [data]);
  const total = data.reduce((s, d) => s + d.passed + d.warnings + d.failed, 0);
  return (
    <ChartCard
      title={title}
      description={`${total} completed runs by check type`}
      series={SERIES}
      action={action}
      table={{ columns: ['Check', 'Passed', 'Warnings', 'Failed'], rows: rows.map((r) => [validationType[r.type].label, r.passed, r.warnings, r.failed]) }}
      chart={
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap="30%">
            <CartesianGrid horizontal={false} stroke="var(--viz-gridline)" />
            <XAxis type="number" {...axisProps} allowDecimals={false} />
            <YAxis type="category" dataKey="name" {...axisProps} width={64} />
            <Tooltip cursor={{ fill: 'var(--ef-surface-2)', opacity: 0.6 }} content={(p) => <ChartTooltip active={p.active} payload={p.payload as never} label={p.label as string} series={SERIES} />} />
            <Bar dataKey="passed" stackId="v" fill={OUTCOME_SERIES.pass.color} stroke="var(--ef-surface)" strokeWidth={2} maxBarSize={20} isAnimationActive={false} />
            <Bar dataKey="warnings" stackId="v" fill={OUTCOME_SERIES.warn.color} stroke="var(--ef-surface)" strokeWidth={2} maxBarSize={20} isAnimationActive={false} />
            <Bar dataKey="failed" stackId="v" fill={OUTCOME_SERIES.fail.color} stroke="var(--ef-surface)" strokeWidth={2} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}
