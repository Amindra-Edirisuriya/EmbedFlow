import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, DollarSign, Download, Factory, Hash, Link2, ListTree, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { useDebounce } from '@/hooks/useDebounce';
import { errorMessage } from '@/lib/api';
import { bomService } from '@/services/bom.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import type { BomItem } from '@/types';
import { formatCurrency } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Button, IconButton } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge } from '@/components/common/Badge';
import { FilterBar, SearchInput } from '@/components/common/FilterBar';
import { Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { AddBomItemModal } from '@/components/bom/AddBomItemModal';

/** Quantity cell that edits in place: Enter or blur saves, Escape cancels. */
function QuantityCell({ item, projectId }: { item: BomItem; projectId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (quantity: number) => bomService.update(item._id, { quantity }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bom', projectId] });
      setDraft(null);
    },
    onError: (e) => {
      toast.error('Quantity not saved', errorMessage(e));
      setDraft(null);
    },
  });
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (!Number.isInteger(n) || n < 1 || n > 100000) {
      toast.error('Invalid quantity', 'Enter a whole number between 1 and 100000.');
      setDraft(null);
      return;
    }
    if (n === item.quantity) setDraft(null);
    else save.mutate(n);
  };

  return (
    <input
      type="number"
      min={1}
      step={1}
      aria-label={`Quantity for ${item.reference}`}
      value={draft ?? String(item.quantity)}
      disabled={save.isPending}
      onFocus={(e) => {
        setDraft(String(item.quantity));
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(null);
          requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
        }
      }}
      className={cn(
        'h-7 w-20 rounded border border-transparent bg-transparent px-2 text-right tabular-nums outline-none hover:border-line focus:border-primary focus:bg-surface',
        save.isPending && 'opacity-60',
      )}
    />
  );
}

export default function BomPage() {
  const [params, setParams] = useSearchParams();
  const projectId = params.get('project') ?? '';
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim());
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<BomItem | null>(null);
  const qc = useQueryClient();
  const toast = useToast();

  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }) });
  const bom = useQuery({
    queryKey: qk.bom(projectId, debounced),
    queryFn: () => bomService.get(projectId, debounced || undefined),
    enabled: !!projectId,
    placeholderData: (p, prevQuery) => (prevQuery?.queryKey[1] === projectId ? p : undefined),
  });
  const remove = useMutation({
    mutationFn: (id: string) => bomService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bom', projectId] });
      toast.success('Line removed', removing?.reference);
      setRemoving(null);
    },
    onError: (e) => toast.error('Remove failed', errorMessage(e)),
  });

  const exportCsv = async () => {
    try {
      await bomService.exportCsv(projectId);
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    }
  };

  // Default to the first project so the page is never blank.
  if (!projectId && projects.data?.length) {
    return <Navigate to={`/bom?project=${projects.data[0]._id}`} replace />;
  }

  const s = bom.data?.summary;
  const items = bom.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Bill of Materials"
        description="Per-project parts list with reference designators, quantities and an estimated build cost."
        actions={
          projectId && (
            <>
              <Button icon={<Download />} onClick={exportCsv} disabled={!s?.lineItems}>
                Export CSV
              </Button>
              <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
                Add item
              </Button>
            </>
          )
        }
      />

      {projects.isLoading ? (
        <LoadingState className="py-24" />
      ) : projects.isError ? (
        <ErrorState error={projects.error} onRetry={() => projects.refetch()} />
      ) : !projects.data?.length ? (
        <Card>
          <EmptyState icon={<ListTree />} title="No projects yet" description="A BOM belongs to a project. Create one first." action={<Link to="/projects?new=1"><Button variant="primary">Create project</Button></Link>} />
        </Card>
      ) : (
        <>
          <FilterBar>
            <Select aria-label="Project" value={projectId} onChange={(e) => setParams({ project: e.target.value }, { replace: true })} className="sm:w-72">
              {projects.data.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.key} · {p.name}
                </option>
              ))}
            </Select>
            <SearchInput value={search} onChange={setSearch} placeholder="Search reference, part number, name" className="sm:w-80" />
          </FilterBar>

          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Line items" value={s?.lineItems ?? '—'} icon={<Hash />} tone="primary" hint={s ? `${s.linkedToLibrary} linked to library` : undefined} />
            <StatCard label="Total parts" value={s?.totalQuantity ?? '—'} icon={<Boxes />} tone="info" hint="Per assembled board" />
            <StatCard label="Manufacturers" value={s?.uniqueManufacturers ?? '—'} icon={<Factory />} tone="violet" />
            <StatCard label="Est. cost per board" value={s ? formatCurrency(s.estimatedCost) : '—'} icon={<DollarSign />} tone="success" hint="Unit price × quantity" />
          </div>

          <Card>
            {bom.isLoading ? (
              <LoadingState />
            ) : bom.isError ? (
              <ErrorState error={bom.error} onRetry={() => bom.refetch()} />
            ) : items.length === 0 ? (
              <EmptyState
                icon={<ListTree />}
                title={debounced ? 'No lines match your search' : 'This BOM is empty'}
                description={debounced ? 'Try a different reference or part number.' : 'Add parts from the component library or enter them manually.'}
                action={
                  !debounced && (
                    <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
                      Add item
                    </Button>
                  )
                }
              />
            ) : (
              <Table minWidth={1040}>
                <THead>
                  <Th>Reference</Th>
                  <Th>Component</Th>
                  <Th>Manufacturer</Th>
                  <Th>Part number</Th>
                  <Th>Package</Th>
                  <Th className="text-right">Qty</Th>
                  <Th className="text-right">Unit price</Th>
                  <Th className="text-right">Extended</Th>
                  <Th className="w-12">
                    <span className="sr-only">Actions</span>
                  </Th>
                </THead>
                <tbody>
                  {items.map((i) => (
                    <Tr key={i._id}>
                      <Td className="max-w-40 font-mono text-xs font-medium" title={i.reference}>
                        <span className="line-clamp-2 break-words">{i.reference}</span>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <span className="max-w-60 truncate">{i.name}</span>
                          {i.component && (
                            <Link to={`/components/${i.component}`} title="Linked to component library" aria-label={`Open ${i.partNumber} in library`} className="text-fg-subtle hover:text-primary">
                              <Link2 className="size-3.5" />
                            </Link>
                          )}
                          {i.isDemo && <DemoBadge />}
                        </div>
                        {i.notes && <p className="mt-0.5 truncate text-[11px] text-fg-subtle">{i.notes}</p>}
                      </Td>
                      <Td className="text-fg-muted">{i.manufacturer || '—'}</Td>
                      <Td className="font-mono text-xs">{i.partNumber || '—'}</Td>
                      <Td className="max-w-36 truncate font-mono text-xs text-fg-muted" title={i.package}>
                        {i.package || '—'}
                      </Td>
                      <Td className="py-1 text-right">
                        <QuantityCell item={i} projectId={projectId} />
                      </Td>
                      <Td className="text-right tabular-nums text-fg-muted">{formatCurrency(i.unitPrice)}</Td>
                      <Td className="text-right font-medium tabular-nums">{formatCurrency(i.unitPrice * i.quantity)}</Td>
                      <Td>
                        <IconButton label={`Remove ${i.reference}`} onClick={() => setRemoving(i)} className="hover:text-danger">
                          <Trash2 />
                        </IconButton>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
                {!debounced && s && (
                  <tfoot>
                    <tr className="border-t border-line bg-surface-2/50 text-[13px] font-medium">
                      <td className="px-4 py-2.5" colSpan={5}>
                        Total
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{s.totalQuantity}</td>
                      <td />
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(s.estimatedCost)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </Table>
            )}
          </Card>
          <p className="mt-3 text-xs text-fg-subtle">Click a quantity to edit it. Prices are estimates from your library and are not live distributor pricing.</p>
        </>
      )}

      {projectId && <AddBomItemModal open={adding} onClose={() => setAdding(false)} projectId={projectId} />}
      <ConfirmDialog
        open={!!removing}
        title="Remove BOM line?"
        message={`${removing?.reference} (${removing?.partNumber || removing?.name}) will be removed from this project's BOM.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing._id)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
