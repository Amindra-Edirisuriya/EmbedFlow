import { useState, type ReactNode } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { Card, CardHeader } from '@/components/common/Card';
import { Segmented } from '@/components/common/Tabs';

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
}

/** Legend keys mirror the mark (rectangles for bars). Text stays in text ink. */
export function ChartLegend({ series }: { series: SeriesDef[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5 text-xs text-fg-muted">
          <span className="size-2.5 rounded-[2px]" style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

interface TooltipPayload {
  dataKey?: string | number;
  value?: number | string;
}

/** Tooltip: value leads, series name follows, keyed with a short line in the series color. */
export function ChartTooltip({ active, payload, label, series, formatLabel }: { active?: boolean; payload?: TooltipPayload[]; label?: string | number; series: SeriesDef[]; formatLabel?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-36 rounded-md border border-line-strong bg-surface px-3 py-2 shadow-lg shadow-black/30">
      <p className="mb-1.5 text-[11px] text-fg-subtle">{formatLabel ? formatLabel(String(label)) : label}</p>
      <ul className="space-y-1">
        {series.map((s) => {
          const p = payload.find((x) => x.dataKey === s.key);
          return (
            <li key={s.key} className="flex items-center gap-2 text-xs">
              <span className="h-0.5 w-3 rounded" style={{ background: s.color }} aria-hidden />
              <span className="font-semibold text-fg tabular-nums">{p?.value ?? 0}</span>
              <span className="text-fg-muted">{s.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Chart card with a Chart / Table toggle so every value is reachable without hover or color. */
export function ChartCard({
  title,
  description,
  series,
  chart,
  table,
  action,
}: {
  title: string;
  description?: string;
  series: SeriesDef[];
  chart: ReactNode;
  table: { columns: string[]; rows: (string | number)[][] };
  action?: ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card className="flex flex-col">
      <CardHeader
        title={title}
        description={description}
        actions={
          <>
            {action}
            <Segmented
              label={`${title} view`}
              value={view}
              onChange={setView}
              options={[
                { id: 'chart', label: 'Chart', icon: <BarChart3 /> },
                { id: 'table', label: 'Table', icon: <Table2 /> },
              ]}
            />
          </>
        }
      />
      <div className="flex flex-1 flex-col p-4">
        {view === 'chart' ? (
          <>
            {series.length > 1 && (
              <div className="mb-3">
                <ChartLegend series={series} />
              </div>
            )}
            <div className="min-h-56 flex-1">{chart}</div>
          </>
        ) : (
          <div className="ef-scroll max-h-72 overflow-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-line">
                  {table.columns.map((c, i) => (
                    <th key={c} scope="col" className={`py-2 text-[11px] font-medium tracking-wider text-fg-subtle uppercase ${i > 0 ? 'text-right' : ''}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-b border-line last:border-0">
                    {r.map((cell, j) => (
                      <td key={j} className={`py-1.5 ${j > 0 ? 'text-right tabular-nums' : ''}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
