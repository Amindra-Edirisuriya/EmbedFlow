import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TestStats } from '@/types';
import { testCategory } from '@/utils/labels';
import { ChartCard, ChartTooltip, type SeriesDef } from '@/components/dashboard/ChartParts';
import { axisProps, OUTCOME_SERIES } from '@/components/dashboard/chartTheme';

const SERIES: SeriesDef[] = [
  { key: 'passed', label: 'Passed', color: OUTCOME_SERIES.pass.color },
  { key: 'pending', label: 'Pending', color: OUTCOME_SERIES.warn.color },
  { key: 'failed', label: 'Failed', color: OUTCOME_SERIES.fail.color },
];

/** Latest-run case outcomes per test category, stacked. */
export function TestCategoryChart({ data }: { data: TestStats['byCategory'] }) {
  const rows = useMemo(() => data.map((d) => ({ ...d, name: testCategory[d.category] })), [data]);
  const total = data.reduce((s, d) => s + d.passed + d.pending + d.failed, 0);
  return (
    <ChartCard
      title="Results by category"
      description={`${total} test cases from the latest run of each suite`}
      series={SERIES}
      table={{ columns: ['Category', 'Passed', 'Pending', 'Failed'], rows: rows.map((r) => [r.name, r.passed, r.pending, r.failed]) }}
      chart={
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap="30%">
            <CartesianGrid horizontal={false} stroke="var(--viz-gridline)" />
            <XAxis type="number" {...axisProps} allowDecimals={false} />
            <YAxis type="category" dataKey="name" {...axisProps} width={128} />
            <Tooltip cursor={{ fill: 'var(--ef-surface-2)', opacity: 0.6 }} content={(p) => <ChartTooltip active={p.active} payload={p.payload as never} label={p.label as string} series={SERIES} />} />
            <Bar dataKey="passed" stackId="t" fill={OUTCOME_SERIES.pass.color} stroke="var(--ef-surface)" strokeWidth={2} maxBarSize={20} isAnimationActive={false} />
            <Bar dataKey="pending" stackId="t" fill={OUTCOME_SERIES.warn.color} stroke="var(--ef-surface)" strokeWidth={2} maxBarSize={20} isAnimationActive={false} />
            <Bar dataKey="failed" stackId="t" fill={OUTCOME_SERIES.fail.color} stroke="var(--ef-surface)" strokeWidth={2} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}
