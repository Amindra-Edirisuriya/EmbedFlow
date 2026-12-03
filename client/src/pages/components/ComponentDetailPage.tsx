import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, FileText, ListTree, Pencil, Trash2 } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { errorMessage } from '@/lib/api';
import { componentsService } from '@/services/components.service';
import { qk } from '@/services/queryKeys';
import { formatCurrency, formatDate } from '@/utils/format';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge } from '@/components/common/Badge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { ComponentFormModal } from '@/components/components/ComponentFormModal';

export default function ComponentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const q = useQuery({ queryKey: qk.component(id), queryFn: () => componentsService.get(id) });
  const c = q.data;
  useBreadcrumbLabel(c?.partNumber);

  const remove = useMutation({
    mutationFn: () => componentsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['components'] });
      toast.success('Component deleted', c?.partNumber);
      navigate('/components', { replace: true });
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  if (q.isLoading) return <LoadingState className="py-24" />;
  if (q.isError || !c) return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />;

  const totalQty = c.usedIn.reduce((s, u) => s + u.quantity, 0);

  return (
    <>
      <Link to="/components" className="mb-3 inline-flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> Component Library
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2 font-mono">
            {c.partNumber} {c.isDemo && <DemoBadge />}
          </span>
        }
        documentTitle={c.partNumber}
        description={`${c.name} · ${c.manufacturer}`}
        actions={
          <>
            <Button icon={<Pencil />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="ghost" className="text-danger" icon={<Trash2 />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Specifications" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'Category', value: c.category },
                  { label: 'Manufacturer', value: c.manufacturer },
                  { label: 'Part number', value: <span className="font-mono">{c.partNumber}</span> },
                  { label: 'Package', value: c.package || '—' },
                  { label: 'Value', value: c.value || '—' },
                  { label: 'Voltage rating', value: c.voltageRating || '—' },
                  { label: 'Current rating', value: c.currentRating || '—' },
                  { label: 'Power rating', value: c.powerRating || '—' },
                ]}
              />
              {c.description && <p className="mt-4 border-t border-line pt-4 text-sm text-fg-muted">{c.description}</p>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Used in projects" description="BOM lines that link to this part or share its part number." icon={<ListTree />} />
            {c.usedIn.length === 0 ? (
              <EmptyState title="Not used in any BOM yet" description="Open a project's bill of materials and add this part from the library." action={<Button onClick={() => navigate('/bom')}>Open BOM</Button>} />
            ) : (
              <Table minWidth={480}>
                <THead>
                  <Th>Project</Th>
                  <Th>Reference</Th>
                  <Th className="text-right">Quantity</Th>
                </THead>
                <tbody>
                  {c.usedIn.map((u) => (
                    <Tr key={u._id} interactive onClick={() => navigate(`/bom?project=${u.project._id}`)}>
                      <Td>
                        <span className="font-mono text-xs text-fg-subtle">{u.project.key}</span> {u.project.name}
                      </Td>
                      <Td className="font-mono text-xs">{u.reference}</Td>
                      <Td className="text-right tabular-nums">{u.quantity}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Inventory & pricing" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'Unit price', value: formatCurrency(c.unitPrice) },
                  { label: 'Stock on hand', value: <span className={c.stock === 0 ? 'text-danger' : ''}>{c.stock}</span> },
                  { label: 'Required across BOMs', value: totalQty },
                  { label: 'Shortfall', value: totalQty > c.stock ? <span className="text-warning">{totalQty - c.stock} units</span> : 'None' },
                  { label: 'Added', value: formatDate(c.createdAt) },
                  { label: 'Last updated', value: formatDate(c.updatedAt) },
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Datasheet" icon={<FileText />} />
            <CardBody>
              {c.datasheetUrl ? (
                <a href={c.datasheetUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 break-all text-sm text-primary hover:underline">
                  <ExternalLink className="size-4 shrink-0" />
                  {new URL(c.datasheetUrl).hostname}
                </a>
              ) : (
                <p className="text-sm text-fg-subtle">No datasheet link. Edit the component to add one.</p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <ComponentFormModal open={editing} onClose={() => setEditing(false)} component={c} />
      <ConfirmDialog
        open={deleting}
        title="Delete component?"
        message={`${c.partNumber} will be removed from the library. BOM lines keep their copied details but are unlinked.`}
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setDeleting(false)}
      />
    </>
  );
}
