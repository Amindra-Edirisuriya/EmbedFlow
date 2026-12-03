import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { errorMessage, fieldErrors } from '@/lib/api';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { testsService } from '@/services/tests.service';
import { TEST_CATEGORIES } from '@/types';
import { testCategory } from '@/utils/labels';
import { Button, IconButton } from '@/components/common/Button';
import { Field, Input, Select, Textarea } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';

const schema = z.object({
  projectId: z.string().min(1, 'Select a project'),
  name: z.string().trim().min(2, 'Name is required').max(140),
  description: z.string().trim().max(1000),
  category: z.enum(TEST_CATEGORIES),
  cases: z
    .array(z.object({ name: z.string().trim().min(1, 'Case name is required').max(200), kind: z.enum(['automated', 'manual']) }))
    .min(1, 'Add at least one test case')
    .max(200),
});
type Values = z.infer<typeof schema>;

const defaults = (projectId = ''): Values => ({ projectId, name: '', description: '', category: 'unit', cases: [{ name: '', kind: 'automated' }] });

export function SuiteFormModal({ open, onClose, defaultProject }: { open: boolean; onClose: () => void; defaultProject?: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }), enabled: open });
  const { register, control, handleSubmit, formState, reset, setError } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults(defaultProject) });
  const { fields, append, remove } = useFieldArray({ control, name: 'cases' });

  useEffect(() => {
    if (open) reset(defaults(defaultProject));
  }, [open, defaultProject, reset]);

  const create = useMutation({
    mutationFn: (v: Values) => testsService.createSuite(v),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ['tests'] });
      toast.success('Test suite created', s.name);
      onClose();
      navigate(`/testing/suites/${s._id}`);
    },
    onError: (err) => {
      const f = fieldErrors(err);
      f.forEach((x) => setError(x.path as keyof Values, { message: x.message }));
      if (!f.length) toast.error('Could not create suite', errorMessage(err));
    },
  });
  const e = formState.errors;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="New test suite"
      description="Automated cases are executed by the simulated runner. Manual cases stay pending until someone records a result."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="suite-form" loading={create.isPending}>
            Create suite
          </Button>
        </>
      }
    >
      <form id="suite-form" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Project" required error={e.projectId?.message}>
          {(a) => (
            <Select {...a} {...register('projectId')} key={projects.data ? 'ready' : 'loading'}>
              <option value="">Select a project…</option>
              {projects.data?.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.key} · {p.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Category" required error={e.category?.message}>
          {(a) => (
            <Select {...a} {...register('category')}>
              {TEST_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {testCategory[c]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Suite name" required error={e.name?.message} className="sm:col-span-2">
          {(a) => <Input {...a} {...register('name')} placeholder="e.g. Power rail bring-up" />}
        </Field>
        <Field label="Description" error={e.description?.message} className="sm:col-span-2">
          {(a) => <Textarea {...a} {...register('description')} rows={2} />}
        </Field>

        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium">
            Test cases <span className="text-danger">*</span> <span className="font-normal text-fg-subtle">({fields.length})</span>
          </legend>
          <ul className="space-y-2">
            {fields.map((f, i) => (
              <li key={f.id} className="flex items-start gap-2">
                <span className="mt-2.5 w-6 shrink-0 text-right font-mono text-[11px] text-fg-subtle">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <Input aria-label={`Case ${i + 1} name`} {...register(`cases.${i}.name`)} placeholder="e.g. 3V3 rail within ±3% under load" aria-invalid={!!e.cases?.[i]?.name} />
                  {e.cases?.[i]?.name && <p className="mt-1 text-xs text-danger">{e.cases[i]?.name?.message}</p>}
                </div>
                <Select aria-label={`Case ${i + 1} type`} {...register(`cases.${i}.kind`)} className="w-32 shrink-0">
                  <option value="automated">Automated</option>
                  <option value="manual">Manual</option>
                </Select>
                <IconButton label={`Remove case ${i + 1}`} onClick={() => remove(i)} disabled={fields.length === 1} className="mt-0.5">
                  <X />
                </IconButton>
              </li>
            ))}
          </ul>
          {e.cases?.message && <p className="mt-1 text-xs text-danger">{e.cases.message}</p>}
          <Button size="xs" variant="ghost" icon={<Plus />} className="mt-2 ml-8" onClick={() => append({ name: '', kind: 'automated' })} disabled={fields.length >= 200}>
            Add case
          </Button>
        </fieldset>
      </form>
    </Modal>
  );
}
