import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Trash2 } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { errorMessage } from '@/lib/api';
import { qk } from '@/services/queryKeys';
import { reportsService } from '@/services/reports.service';
import { formatDate, formatDateTime } from '@/utils/format';
import { reportCategory } from '@/utils/labels';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { SearchInput } from '@/components/common/FilterBar';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';

const PAGE = 50;

export default function ReportDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [deleting, setDeleting] = useState(false);
  const q = useQuery({ queryKey: qk.report(id), queryFn: () => reportsService.get(id) });
  const r = q.data;
  useBreadcrumbLabel(r?.title);

  const rows = useMemo(() => {
    const all = r?.rows ?? [];
    const s = search.trim().toLowerCase();
    return s ? all.filter((row) => row.some((c) => String(c).toLowerCase().includes(s))) : all;
  }, [r, search]);

  const remove = useMutation({
    mutationFn: () => reportsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Report deleted');
      navigate('/reports', { replace: true });
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !r) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const download = async (format: 'csv' | 'json') => {
    try {
      await reportsService.download(r._id, format);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    }
  };
  const numeric = r.columns.map((_, i) => (r.rows ?? []).length > 0 && (r.rows ?? []).every((row) => typeof row[i] === 'number'));

  return (
    <>
      <Link to="/reports" className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> Reports
      </Link>
      <PageHeader
        title={r.title}
        description={`${reportCategory[r.category].label} · ${r.projectName} · ${r.from || r.to ? `${r.from ? formatDate(r.from) : '…'} – ${r.to ? formatDate(r.to) : 'now'}` : 'All time'} · generated ${formatDateTime(r.createdAt)} by ${r.generatedBy}`}
        actions={
          <>
            <Button variant="danger" icon={<Trash2 />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
            <Button icon={<Download />} onClick={() => download('json')}>
              JSON
            </Button>
            <Button variant="primary" icon={<Download />} onClick={() => download('csv')}>
              CSV
            </Button>
          </>
        }
      />

      {r.summary.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {r.summary.map((s) => (
            <div key={s.label} className="rounded-lg border border-line bg-surface p-3">
              <p className="text-xs text-fg-muted">{s.label}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <Card>
        <CardHeader
          title="Data preview"
          description={`${rows.length} of ${r.rows?.length ?? 0} rows`}
          actions={<SearchInput value={search} onChange={(v) => { setSearch(v); setLimit(PAGE); }} placeholder="Filter rows" className="w-56" />}
        />
        {!rows.length ? (
          <EmptyState title={search ? 'No rows match' : 'No data for this period'} description={search ? undefined : 'Try a wider date range or a different project.'} />
        ) : (
          <>
            <Table minWidth={Math.max(720, r.columns.length * 120)}>
              <THead>
                {r.columns.map((c, i) => (
                  <Th key={c} className={numeric[i] ? 'text-right' : undefined}>
                    {c}
                  </Th>
                ))}
              </THead>
              <tbody>
                {rows.slice(0, limit).map((row, ri) => (
                  <Tr key={ri}>
                    {row.map((cell, ci) => (
                      <Td key={ci} className={numeric[ci] ? 'text-right tabular-nums' : 'max-w-72 truncate'} title={String(cell)}>
                        {cell === '' ? '—' : cell}
                      </Td>
                    ))}
                  </Tr>
                ))}
              </tbody>
            </Table>
            {rows.length > limit && (
              <div className="border-t border-line p-3 text-center">
                <Button variant="ghost" size="xs" onClick={() => setLimit((l) => l + PAGE)}>
                  Show {Math.min(PAGE, rows.length - limit)} more
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <ConfirmDialog open={deleting} title="Delete report?" message={`${r.title} will be deleted. You can regenerate it at any time.`} loading={remove.isPending} onConfirm={() => remove.mutate()} onClose={() => setDeleting(false)} />
    </>
  );
}
