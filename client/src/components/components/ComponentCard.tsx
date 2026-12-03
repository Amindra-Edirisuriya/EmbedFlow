import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import type { Component } from '@/types';
import { formatCurrency } from '@/utils/format';
import { DemoBadge } from '@/components/common/Badge';

export function Spec({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded border border-line bg-surface-2/60 px-1.5 py-0.5 text-[11px]">
      <span className="text-fg-subtle">{label}</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}

export function ComponentCard({ c }: { c: Component }) {
  return (
    <div className="group flex flex-col rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="mb-0.5 flex items-center gap-2 text-[11px] text-fg-subtle">
            {c.category} {c.isDemo && <DemoBadge />}
          </p>
          <Link to={`/components/${c._id}`} className="block truncate font-mono text-[13px] font-semibold group-hover:text-primary">
            {c.partNumber}
          </Link>
          <p className="truncate text-[13px] text-fg-muted">{c.name}</p>
        </div>
        {c.value && <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">{c.value}</span>}
      </div>
      <p className="mt-2 text-xs text-fg-subtle">
        {c.manufacturer} · {c.package || 'package n/a'}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Spec label="V" value={c.voltageRating} />
        <Spec label="I" value={c.currentRating} />
        <Spec label="P" value={c.powerRating} />
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs" style={{ marginTop: 'max(0.75rem, auto)' }}>
        <span className="text-fg-muted">
          {formatCurrency(c.unitPrice)} · <span className={c.stock === 0 ? 'text-danger' : ''}>{c.stock} in stock</span>
        </span>
        {c.datasheetUrl && (
          <a href={c.datasheetUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary hover:underline">
            <FileText className="size-3.5" /> Datasheet
          </a>
        )}
      </div>
    </div>
  );
}
