import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/features/toast/context';
import { errorMessage, fieldErrors } from '@/lib/api';
import { componentsService } from '@/services/components.service';
import { COMPONENT_CATEGORIES, type Component, type ComponentCategory } from '@/types';
import { Button } from '@/components/common/Button';
import { Field, Input, Select, Textarea } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(140),
  category: z.enum(COMPONENT_CATEGORIES),
  manufacturer: z.string().trim().min(1, 'Manufacturer is required').max(80),
  partNumber: z.string().trim().min(1, 'Part number is required').max(80),
  package: z.string().trim().max(40),
  value: z.string().trim().max(40),
  description: z.string().trim().max(1000),
  voltageRating: z.string().trim().max(30),
  currentRating: z.string().trim().max(30),
  powerRating: z.string().trim().max(30),
  datasheetUrl: z.union([z.literal(''), z.url('Enter a valid URL (https://…)')]),
  unitPrice: z.number({ message: 'Enter a number' }).min(0, 'Cannot be negative').max(100000),
  stock: z.number({ message: 'Enter a whole number' }).int('Whole numbers only').min(0, 'Cannot be negative'),
});
type Values = z.infer<typeof schema>;

const defaults = (c?: Component, category?: ComponentCategory): Values => ({
  name: c?.name ?? '',
  category: c?.category ?? category ?? 'Resistors',
  manufacturer: c?.manufacturer ?? '',
  partNumber: c?.partNumber ?? '',
  package: c?.package ?? '',
  value: c?.value ?? '',
  description: c?.description ?? '',
  voltageRating: c?.voltageRating ?? '',
  currentRating: c?.currentRating ?? '',
  powerRating: c?.powerRating ?? '',
  datasheetUrl: c?.datasheetUrl ?? '',
  unitPrice: c?.unitPrice ?? 0,
  stock: c?.stock ?? 0,
});

export function ComponentFormModal({ open, onClose, component, defaultCategory }: { open: boolean; onClose: () => void; component?: Component; defaultCategory?: ComponentCategory }) {
  const isEdit = !!component;
  const qc = useQueryClient();
  const toast = useToast();
  const { register, handleSubmit, formState, reset, setError } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults(component, defaultCategory) });

  useEffect(() => {
    if (open) reset(defaults(component, defaultCategory));
  }, [open, component, defaultCategory, reset]);

  const mutation = useMutation({
    mutationFn: (v: Values) => (isEdit ? componentsService.update(component._id, v) : componentsService.create(v)),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['components'] });
      qc.invalidateQueries({ queryKey: ['component', c._id] });
      toast.success(isEdit ? 'Component updated' : 'Component added', c.partNumber);
      onClose();
    },
    onError: (err) => {
      const f = fieldErrors(err);
      f.forEach((x) => setError(x.path as keyof Values, { message: x.message }));
      if (!f.length) toast.error('Could not save component', errorMessage(err));
    },
  });
  const e = formState.errors;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit ${component.partNumber}` : 'Add component'}
      description="Electrical ratings are free text so units stay exactly as written in the datasheet."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="component-form" loading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Add component'}
          </Button>
        </>
      }
    >
      <form id="component-form" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Component name" required error={e.name?.message} className="sm:col-span-2">
          {(a) => <Input {...a} {...register('name')} placeholder="e.g. MLCC 100 nF 16 V X7R" />}
        </Field>
        <Field label="Category" required error={e.category?.message}>
          {(a) => (
            <Select {...a} {...register('category')}>
              {COMPONENT_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Manufacturer" required error={e.manufacturer?.message}>
          {(a) => <Input {...a} {...register('manufacturer')} placeholder="e.g. Murata" />}
        </Field>
        <Field label="Part number" required error={e.partNumber?.message} hint="Must be unique in your library">
          {(a) => <Input {...a} {...register('partNumber')} className="font-mono" placeholder="e.g. GRM188R71C104KA01D" />}
        </Field>
        <Field label="Package" error={e.package?.message}>
          {(a) => <Input {...a} {...register('package')} placeholder="e.g. 0603, SOT-23, QFN-28" />}
        </Field>
        <Field label="Value" error={e.value?.message}>
          {(a) => <Input {...a} {...register('value')} placeholder="e.g. 10kΩ, 100nF" />}
        </Field>
        <Field label="Voltage rating" error={e.voltageRating?.message}>
          {(a) => <Input {...a} {...register('voltageRating')} placeholder="e.g. 16 V" />}
        </Field>
        <Field label="Current rating" error={e.currentRating?.message}>
          {(a) => <Input {...a} {...register('currentRating')} placeholder="e.g. 3 A" />}
        </Field>
        <Field label="Power rating" error={e.powerRating?.message}>
          {(a) => <Input {...a} {...register('powerRating')} placeholder="e.g. 0.1 W" />}
        </Field>
        <Field label="Unit price (USD)" error={e.unitPrice?.message}>
          {(a) => <Input {...a} {...register('unitPrice', { valueAsNumber: true })} type="number" step="0.001" min={0} />}
        </Field>
        <Field label="Stock on hand" error={e.stock?.message}>
          {(a) => <Input {...a} {...register('stock', { valueAsNumber: true })} type="number" step="1" min={0} />}
        </Field>
        <Field label="Datasheet URL" error={e.datasheetUrl?.message} className="sm:col-span-2">
          {(a) => <Input {...a} {...register('datasheetUrl')} placeholder="https://…" />}
        </Field>
        <Field label="Description" error={e.description?.message} className="sm:col-span-2">
          {(a) => <Textarea {...a} {...register('description')} rows={2} placeholder="Typical use in your designs" />}
        </Field>
      </form>
    </Modal>
  );
}
