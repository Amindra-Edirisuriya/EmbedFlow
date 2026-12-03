import { useState } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Search } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { useDebounce } from '@/hooks/useDebounce';
import { errorMessage, fieldErrors } from '@/lib/api';
import { bomService } from '@/services/bom.service';
import { componentsService } from '@/services/components.service';
import { qk } from '@/services/queryKeys';
import type { BomItemInput, Component } from '@/types';
import { formatCurrency } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Button } from '@/components/common/Button';
import { Field, Input } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';
import { Spinner } from '@/components/common/States';
import { Segmented } from '@/components/common/Tabs';

const ADD_KEY = ['bom', 'add'];
type Mode = 'library' | 'manual';
type Errors = Partial<Record<string, string>>;

const emptyManual = { name: '', manufacturer: '', partNumber: '', package: '', unitPrice: '' };

/** Inner form mounts only while the modal is open, so every open starts clean. */
function AddForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('library');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim());
  const [selected, setSelected] = useState<Component | null>(null);
  const [reference, setReference] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [manual, setManual] = useState(emptyManual);
  const [errors, setErrors] = useState<Errors>({});

  const library = useQuery({
    queryKey: qk.components({ search: debounced || undefined }),
    queryFn: () => componentsService.list({ search: debounced || undefined }),
    enabled: mode === 'library',
    placeholderData: (p) => p,
  });

  const add = useMutation({
    mutationKey: ADD_KEY,
    mutationFn: (body: BomItemInput) => bomService.add(body),
    onSuccess: (item) => {
      qc.invalidateQueries({ queryKey: ['bom', projectId] });
      qc.invalidateQueries({ queryKey: ['component'] });
      toast.success('Added to BOM', `${item.reference} · ${item.partNumber || item.name} ×${item.quantity}`);
      onDone();
    },
    onError: (err) => {
      const f = fieldErrors(err);
      if (f.length) setErrors(Object.fromEntries(f.map((x) => [x.path, x.message])));
      else toast.error('Could not add item', errorMessage(err));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    const qty = Number(quantity);
    if (!reference.trim()) next.reference = 'Reference designator is required, e.g. R1, R2 or U3';
    if (!Number.isInteger(qty) || qty < 1) next.quantity = 'Whole number of at least 1';
    if (mode === 'library' && !selected) next.component = 'Select a component from the library';
    if (mode === 'manual' && manual.name.trim().length < 2) next.name = 'Name is required';
    const price = manual.unitPrice === '' ? undefined : Number(manual.unitPrice);
    if (mode === 'manual' && price !== undefined && (Number.isNaN(price) || price < 0)) next.unitPrice = 'Enter a non-negative number';
    setErrors(next);
    if (Object.keys(next).length) return;

    const base = { projectId, reference: reference.trim(), quantity: qty, notes: notes.trim() };
    add.mutate(
      mode === 'library'
        ? { ...base, componentId: selected!._id }
        : { ...base, name: manual.name.trim(), manufacturer: manual.manufacturer.trim(), partNumber: manual.partNumber.trim(), package: manual.package.trim(), unitPrice: price },
    );
  };

  const setM = (k: keyof typeof emptyManual) => (e: React.ChangeEvent<HTMLInputElement>) => setManual((m) => ({ ...m, [k]: e.target.value }));

  return (
    <form id="bom-add-form" noValidate onSubmit={submit} className="space-y-4">
      <Segmented<Mode>
        label="Source"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setErrors({});
        }}
        options={[
          { id: 'library', label: 'From component library' },
          { id: 'manual', label: 'Manual entry' },
        ]}
      />

      {mode === 'library' ? (
        <div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" />
            <Input aria-label="Search library" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search part number, name, value…" className="pl-9" />
          </div>
          <div role="listbox" aria-label="Library components" className={cn('mt-2 max-h-56 overflow-y-auto rounded-md border', errors.component ? 'border-danger' : 'border-line')}>
            {library.isLoading ? (
              <div className="flex justify-center p-6">
                <Spinner />
              </div>
            ) : !library.data?.length ? (
              <p className="p-4 text-center text-sm text-fg-subtle">No components match. Switch to manual entry or add the part to the library first.</p>
            ) : (
              library.data.map((c) => {
                const active = selected?._id === c._id;
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    key={c._id}
                    onClick={() => {
                      setSelected(c);
                      setErrors((x) => ({ ...x, component: undefined }));
                    }}
                    className={cn('flex w-full items-center gap-3 border-b border-line px-3 py-2 text-left last:border-0', active ? 'bg-primary-soft' : 'hover:bg-surface-2')}
                  >
                    <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full border', active ? 'border-primary bg-primary text-white' : 'border-line-strong')}>{active && <Check className="size-3" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-xs font-medium">{c.partNumber}</span>
                      <span className="block truncate text-xs text-fg-muted">
                        {c.name} · {c.manufacturer}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-xs text-fg-subtle">
                      {c.package}
                      <span className="block tabular-nums">{formatCurrency(c.unitPrice)}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          {errors.component && <p className="mt-1.5 text-xs text-danger">{errors.component}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name} className="sm:col-span-2">
            {(a) => <Input {...a} value={manual.name} onChange={setM('name')} placeholder="e.g. Tactile switch 6×6 mm" />}
          </Field>
          <Field label="Manufacturer">{(a) => <Input {...a} value={manual.manufacturer} onChange={setM('manufacturer')} />}</Field>
          <Field label="Part number">{(a) => <Input {...a} value={manual.partNumber} onChange={setM('partNumber')} className="font-mono" />}</Field>
          <Field label="Package">{(a) => <Input {...a} value={manual.package} onChange={setM('package')} />}</Field>
          <Field label="Unit price (USD)" error={errors.unitPrice}>
            {(a) => <Input {...a} type="number" min={0} step="0.001" value={manual.unitPrice} onChange={setM('unitPrice')} />}
          </Field>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-3">
        <Field label="Reference designators" required error={errors.reference} hint="Comma separated" className="sm:col-span-2">
          {(a) => <Input {...a} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. C1, C2, C5" className="font-mono" />}
        </Field>
        <Field label="Quantity" required error={errors.quantity}>
          {(a) => <Input {...a} type="number" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />}
        </Field>
        <Field label="Notes" className="sm:col-span-3">
          {(a) => <Input {...a} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional, e.g. DNP on rev A" maxLength={300} />}
        </Field>
      </div>
    </form>
  );
}

export function AddBomItemModal({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId: string }) {
  const pending = useIsMutating({ mutationKey: ADD_KEY }) > 0;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Add BOM line"
      description="Library parts copy their manufacturer, part number, package and price into the line."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="bom-add-form" loading={pending}>
            Add to BOM
          </Button>
        </>
      }
    >
      {open && <AddForm projectId={projectId} onDone={onClose} />}
    </Modal>
  );
}
