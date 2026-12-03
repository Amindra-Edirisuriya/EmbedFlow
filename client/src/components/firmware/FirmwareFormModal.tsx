import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/features/toast/context';
import { errorMessage, fieldErrors } from '@/lib/api';
import { firmwareService } from '@/services/firmware.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import type { Firmware } from '@/types';
import { Button } from '@/components/common/Button';
import { Field, Input, Select, Textarea } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';

const FRAMEWORK_LABEL = { arduino: 'Arduino', espidf: 'ESP-IDF' } as const;

const schema = z.object({
  projectId: z.string().min(1, 'Select a project'),
  name: z.string().trim().min(2, 'Name is required').max(120),
  description: z.string().trim().max(1000),
  repositoryUrl: z.union([z.literal(''), z.url('Enter a valid URL, e.g. https://github.com/org/repo')]),
  branch: z.string().trim().min(1, 'Branch is required').max(120).regex(/^[\w./-]+$/, 'Letters, numbers, . / _ - only'),
  board: z.string().min(1, 'Select a board'),
  framework: z.enum(['arduino', 'espidf']),
  currentVersion: z.string().trim().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, 'Use semantic versioning, e.g. 1.2.0'),
  buildFlags: z.string().max(1600),
});
type Values = z.infer<typeof schema>;

const toValues = (f?: Firmware, projectId = ''): Values => ({
  projectId: f?.project._id ?? projectId,
  name: f?.name ?? '',
  description: f?.description ?? '',
  repositoryUrl: f?.repositoryUrl ?? '',
  branch: f?.branch ?? 'main',
  board: f?.board ?? 'esp32dev',
  framework: f?.framework ?? 'arduino',
  currentVersion: f?.currentVersion ?? '0.1.0',
  buildFlags: f?.buildFlags.join('\n') ?? '',
});

export function FirmwareFormModal({ open, onClose, firmware, defaultProject }: { open: boolean; onClose: () => void; firmware?: Firmware; defaultProject?: string }) {
  const isEdit = !!firmware;
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const boards = useQuery({ queryKey: qk.boards, queryFn: firmwareService.boards, staleTime: Infinity });
  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }), enabled: open && !isEdit });
  const { register, handleSubmit, formState, reset, setError, setValue, control } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(firmware, defaultProject) });

  useEffect(() => {
    if (open) reset(toValues(firmware, defaultProject));
  }, [open, firmware, defaultProject, reset]);

  const boardId = useWatch({ control, name: 'board' });
  const framework = useWatch({ control, name: 'framework' });
  const board = boards.data?.find((b) => b.id === boardId);
  const frameworkInvalid = board && !board.frameworks.includes(framework);

  const mutation = useMutation({
    mutationFn: (v: Values) => {
      const body = { ...v, buildFlags: v.buildFlags.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) };
      if (isEdit) {
        const { projectId: _ignored, ...rest } = body;
        void _ignored;
        return firmwareService.update(firmware._id, rest);
      }
      return firmwareService.create(body);
    },
    onSuccess: (fw) => {
      qc.invalidateQueries({ queryKey: ['firmware'] });
      toast.success(isEdit ? 'Firmware updated' : 'Firmware project added', fw.name);
      onClose();
      if (!isEdit) navigate(`/firmware/${fw._id}`);
    },
    onError: (err) => {
      const f = fieldErrors(err);
      f.forEach((x) => setError(x.path as keyof Values, { message: x.message }));
      if (!f.length) toast.error('Could not save firmware', errorMessage(err));
    },
  });
  const e = formState.errors;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Configure ${firmware.name}` : 'Add firmware project'}
      description="Board and framework map to a PlatformIO environment. Builds in this demo are simulated."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="firmware-form" loading={mutation.isPending} disabled={!!frameworkInvalid}>
            {isEdit ? 'Save configuration' : 'Add firmware'}
          </Button>
        </>
      }
    >
      <form
        id="firmware-form"
        noValidate
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        {!isEdit && (
          <Field label="Project" required error={e.projectId?.message} className="sm:col-span-2">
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
        )}
        <Field label="Firmware name" required error={e.name?.message}>
          {(a) => <Input {...a} {...register('name')} placeholder="e.g. sensor-node-fw" />}
        </Field>
        <Field label="Current version" required error={e.currentVersion?.message}>
          {(a) => <Input {...a} {...register('currentVersion')} className="font-mono" placeholder="1.0.0" />}
        </Field>
        <Field label="Target board" required error={e.board?.message}>
          {(a) => (
            <Select
              {...a}
              key={boards.data ? 'ready' : 'loading'}
              {...register('board', {
                onChange: (ev) => {
                  const b = boards.data?.find((x) => x.id === ev.target.value);
                  if (b && !b.frameworks.includes(framework)) setValue('framework', b.frameworks[0]);
                },
              })}
            >
              {boards.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Framework" required error={e.framework?.message ?? (frameworkInvalid ? 'Not supported on this board' : undefined)}>
          {(a) => (
            <Select {...a} {...register('framework')}>
              {(['arduino', 'espidf'] as const).map((f) => (
                <option key={f} value={f} disabled={!!board && !board.frameworks.includes(f)}>
                  {FRAMEWORK_LABEL[f]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {board && (
          <p className="-mt-2 text-xs text-fg-subtle sm:col-span-2">
            {board.mcu} · {board.platform} · {board.flashKb} KB flash · {board.ramKb} KB RAM · env <span className="font-mono">{board.id}</span>
          </p>
        )}
        <Field label="Repository URL" error={e.repositoryUrl?.message} hint="Optional. Stored as a link only, no credentials.">
          {(a) => <Input {...a} {...register('repositoryUrl')} placeholder="https://github.com/org/repo" />}
        </Field>
        <Field label="Branch" required error={e.branch?.message}>
          {(a) => <Input {...a} {...register('branch')} className="font-mono" />}
        </Field>
        <Field label="Build flags" error={e.buildFlags?.message} hint="One per line, e.g. -DCORE_DEBUG_LEVEL=3" className="sm:col-span-2">
          {(a) => <Textarea {...a} {...register('buildFlags')} rows={3} className="font-mono text-xs" />}
        </Field>
        <Field label="Description" error={e.description?.message} className="sm:col-span-2">
          {(a) => <Textarea {...a} {...register('description')} rows={2} />}
        </Field>
      </form>
    </Modal>
  );
}
