import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DashboardData } from '@/types';
import { ChartCard, ChartTooltip, type SeriesDef } from './ChartParts';
import { axisProps, OUTCOME_SERIES } from './chartTheme';

const SERIES: SeriesDef[] = [
  { key: 'success', label: 'Successful', color: OUTCOME_SERIES.pass.color },
  { key: 'failed', label: 'Failed', color: OUTCOME_SERIES.fail.color },
];
const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function BuildTrendChart({ data }: { data: DashboardData['buildTrend'] }) {
  const total = data.reduce((s, d) => s + d.success + d.failed, 0);
  const ok = data.reduce((s, d) => s + d.success, 0);
  return (
    <ChartCard
      title="Firmware build success / failure"
      description={`Last ${data.length} days · ${total} builds · ${total ? Math.round((ok / total) * 100) : 0}% successful`}
      series={SERIES}
      table={{ columns: ['Date', 'Successful', 'Failed'], rows: data.filter((d) => d.success + d.failed > 0).map((d) => [shortDate(d.date), d.success, d.failed]) }}
      chart={
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--viz-gridline)" />
            <XAxis dataKey="date" {...axisProps} tickFormatter={shortDate} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...axisProps} axisLine={false} allowDecimals={false} width={48} />
            <Tooltip cursor={{ fill: 'var(--ef-surface-2)', opacity: 0.6 }} content={(p) => <ChartTooltip active={p.active} payload={p.payload as never} label={p.label as string} series={SERIES} formatLabel={shortDate} />} />
            <Bar dataKey="success" stackId="b" fill={OUTCOME_SERIES.pass.color} stroke="var(--ef-surface)" strokeWidth={2} maxBarSize={22} isAnimationActive={false} />
            <Bar dataKey="failed" stackId="b" fill={OUTCOME_SERIES.fail.color} stroke="var(--ef-surface)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}
