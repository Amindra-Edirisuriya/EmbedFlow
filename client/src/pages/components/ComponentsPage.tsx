import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Eye, LayoutGrid, List, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { useDebounce } from '@/hooks/useDebounce';
import { errorMessage } from '@/lib/api';
import { componentsService } from '@/services/components.service';
import { qk } from '@/services/queryKeys';
import type { Component, ComponentCategory } from '@/types';
import { formatCurrency } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge } from '@/components/common/Badge';
import { Dropdown } from '@/components/common/Dropdown';
import { FilterBar, SearchInput } from '@/components/common/FilterBar';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Segmented } from '@/components/common/Tabs';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { ComponentCard } from '@/components/components/ComponentCard';
import { ComponentFormModal } from '@/components/components/ComponentFormModal';

type View = 'grid' | 'table';
const VIEW_KEY = 'ef-components-view';

export default function ComponentsPage() {
  const [params, setParams] = useSearchParams();
  const category = (params.get('category') ?? '') as ComponentCategory | '';
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim());
  const [view, setViewState] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'grid'));
  const [formOpen, setFormOpen] = useState(params.get('new') === '1');
  const [editing, setEditing] = useState<Component | undefined>();
  const [deleting, setDeleting] = useState<Component | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const setView = (v: View) => {
    localStorage.setItem(VIEW_KEY, v);
    setViewState(v);
  };
  const setCategory = (c: string) => {
    const next = new URLSearchParams(params);
    if (c) next.set('category', c);
    else next.delete('category');
    setParams(next, { replace: true });
  };

  const filters = { category: category || undefined, search: debounced || undefined };
  const categories = useQuery({ queryKey: qk.componentCategories, queryFn: componentsService.categories });
  const list = useQuery({ queryKey: qk.components(filters), queryFn: () => componentsService.list(filters), placeholderData: (p) => p });
  const remove = useMutation({
    mutationFn: (id: string) => componentsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['components'] });
      toast.success('Component deleted', `${deleting?.partNumber} was removed. Existing BOM lines keep their copied details.`);
      setDeleting(null);
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };
  const openEdit = (c: Component) => {
    setEditing(c);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    if (params.get('new')) {
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  };

  const total = categories.data?.reduce((s, c) => s + c.count, 0) ?? 0;
  const items = list.data ?? [];

  return (
    <>
      <PageHeader
        title="Component Library"
        description="Reusable parts with manufacturer part numbers, ratings and datasheets. Add them to any project's bill of materials."
        actions={
          <Button variant="primary" icon={<Plus />} onClick={openCreate}>
            Add component
          </Button>
        }
      />

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Component categories">
        {[{ category: '', count: total }, ...(categories.data ?? [])].map((c) => {
          const active = category === c.category;
          return (
            <button
              key={c.category || 'all'}
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(c.category)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-1 text-xs transition-colors',
                active ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
              )}
            >
              {c.category || 'All'}
              <span className="tabular-nums text-fg-subtle">{c.count}</span>
            </button>
          );
        })}
      </div>

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, part number, manufacturer, value" className="sm:w-96" />
        <div className="sm:ml-auto">
          <Segmented<View>
            label="Layout"
            value={view}
            onChange={setView}
            options={[
              { id: 'grid', label: 'Card view', icon: <LayoutGrid /> },
              { id: 'table', label: 'Table view', icon: <List /> },
            ]}
          />
        </div>
      </FilterBar>

      {list.isLoading ? (
        <Card>
          <LoadingState />
        </Card>
      ) : list.isError ? (
        <Card>
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Boxes />}
            title={category || debounced ? 'No components match' : 'Your library is empty'}
            description={category || debounced ? 'Try another category or search term.' : 'Add resistors, regulators, MCUs and connectors you use so BOMs stay consistent.'}
            action={
              <Button variant="primary" icon={<Plus />} onClick={openCreate}>
                Add component
              </Button>
            }
          />
        </Card>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((c) => (
            <ComponentCard key={c._id} c={c} />
          ))}
        </div>
      ) : (
        <Card>
          <Table minWidth={960}>
            <THead>
              <Th>Part number</Th>
              <Th>Name</Th>
              <Th>Category</Th>
              <Th>Manufacturer</Th>
              <Th>Package</Th>
              <Th>Ratings</Th>
              <Th className="text-right">Unit price</Th>
              <Th className="text-right">Stock</Th>
              <Th className="w-12">
                <span className="sr-only">Actions</span>
              </Th>
            </THead>
            <tbody>
              {items.map((c) => (
                <Tr key={c._id} interactive onClick={() => navigate(`/components/${c._id}`)}>
                  <Td>
                    <span className="flex items-center gap-2 font-mono text-[12px] font-medium">
                      {c.partNumber} {c.isDemo && <DemoBadge />}
                    </span>
                  </Td>
                  <Td className="max-w-64 truncate">{c.name}</Td>
                  <Td className="text-fg-muted">{c.category}</Td>
                  <Td className="text-fg-muted">{c.manufacturer}</Td>
                  <Td className="font-mono text-xs text-fg-muted">{c.package || '—'}</Td>
                  <Td className="text-xs text-fg-muted">{[c.voltageRating, c.currentRating, c.powerRating].filter(Boolean).join(' · ') || '—'}</Td>
                  <Td className="text-right tabular-nums">{formatCurrency(c.unitPrice)}</Td>
                  <Td className={cn('text-right tabular-nums', c.stock === 0 && 'text-danger')}>{c.stock}</Td>
                  <Td onClick={(e) => e.stopPropagation()}>
                    <Dropdown
                      label={`Actions for ${c.partNumber}`}
                      items={[
                        { label: 'View details', icon: <Eye />, onSelect: () => navigate(`/components/${c._id}`) },
                        { label: 'Edit', icon: <Pencil />, onSelect: () => openEdit(c) },
                        { label: 'Delete', icon: <Trash2 />, danger: true, onSelect: () => setDeleting(c) },
                      ]}
                      trigger={({ toggle, open }) => (
                        <button onClick={toggle} aria-expanded={open} aria-label={`Actions for ${c.partNumber}`} className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg">
                          <MoreHorizontal className="size-4" />
                        </button>
                      )}
                    />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {items.length > 0 && (
        <p className="mt-3 text-xs text-fg-subtle">
          Showing {items.length} of {total} components
        </p>
      )}

      <ComponentFormModal open={formOpen} onClose={closeForm} component={editing} defaultCategory={category || undefined} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete component?"
        message={`${deleting?.partNumber} will be removed from the library. BOM lines that use it keep their copied part details but are no longer linked.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
