import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/features/toast/context';
import { errorMessage, fieldErrors } from '@/lib/api';
import { projectsService } from '@/services/projects.service';
import { HARDWARE_PLATFORMS, PROJECT_CATEGORIES, PROJECT_STATUSES, type Project } from '@/types';
import { toInputDate } from '@/utils/format';
import { projectStatus } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Field, Input, Select, Textarea } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';
import { MCU_SUGGESTIONS, projectSchema, type ProjectFormValues } from './projectSchema';

const today = () => new Date().toISOString().slice(0, 10);

function defaults(p?: Project): ProjectFormValues {
  return {
    name: p?.name ?? '',
    description: p?.description ?? '',
    category: p?.category ?? 'IoT',
    hardwarePlatform: p?.hardwarePlatform ?? 'ESP32',
    microcontroller: p?.microcontroller ?? '',
    status: p?.status ?? 'planning',
    progress: p?.progress ?? 0,
    startDate: p ? toInputDate(p.startDate) : today(),
    targetDate: toInputDate(p?.targetDate),
    repositoryUrl: p?.repositoryUrl ?? '',
  };
}

export function ProjectFormModal({ open, onClose, project }: { open: boolean; onClose: () => void; project?: Project }) {
  const isEdit = !!project;
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const { register, handleSubmit, formState, reset, control, setError } = useForm<ProjectFormValues>({ resolver: zodResolver(projectSchema), defaultValues: defaults(project) });
  const platform = useWatch({ control, name: 'hardwarePlatform' });

  useEffect(() => {
    if (open) reset(defaults(project));
  }, [open, project, reset]);

  const mutation = useMutation({
    mutationFn: (v: ProjectFormValues) => {
      const body = { ...v, startDate: v.startDate || undefined, targetDate: v.targetDate || undefined };
      return isEdit ? projectsService.update(project._id, body) : projectsService.create(body);
    },
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['project', p._id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast.success(isEdit ? 'Project updated' : 'Project created', p.name);
      // Creating navigates straight to the new workspace (which also dismisses the ?new=1 modal)
      if (isEdit) onClose();
      else navigate(`/projects/${p._id}`);
    },
    onError: (err) => {
      const fields = fieldErrors(err);
      fields.forEach((f) => setError(f.path as keyof ProjectFormValues, { message: f.message }));
      if (!fields.length) toast.error('Could not save project', errorMessage(err));
    },
  });

  const e = formState.errors;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit project' : 'New project'}
      description={isEdit ? 'Update project metadata and schedule.' : 'Create a workspace for an embedded hardware and firmware project.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="project-form" loading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form id="project-form" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Project name" required error={e.name?.message} className="sm:col-span-2">
          {(a) => <Input {...a} {...register('name')} placeholder="e.g. Smart Environmental Monitoring System" />}
        </Field>
        <Field label="Description" error={e.description?.message} className="sm:col-span-2">
          {(a) => <Textarea {...a} {...register('description')} rows={3} placeholder="What the device does, key requirements and constraints" />}
        </Field>
        <Field label="Category" required error={e.category?.message}>
          {(a) => (
            <Select {...a} {...register('category')}>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Hardware platform" required error={e.hardwarePlatform?.message}>
          {(a) => (
            <Select {...a} {...register('hardwarePlatform')}>
              {HARDWARE_PLATFORMS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Microcontroller" required error={e.microcontroller?.message} hint="Type or pick a suggestion">
          {(a) => (
            <>
              <Input {...a} {...register('microcontroller')} list="mcu-suggestions" placeholder="e.g. ESP32-WROOM-32E" />
              <datalist id="mcu-suggestions">
                {(MCU_SUGGESTIONS[platform] ?? []).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Repository URL" error={e.repositoryUrl?.message}>
          {(a) => <Input {...a} {...register('repositoryUrl')} placeholder="https://github.com/org/repo" />}
        </Field>
        <Field label="Start date" error={e.startDate?.message}>
          {(a) => <Input {...a} {...register('startDate')} type="date" />}
        </Field>
        <Field label="Target date" error={e.targetDate?.message}>
          {(a) => <Input {...a} {...register('targetDate')} type="date" />}
        </Field>
        {isEdit && (
          <>
            <Field label="Status" error={e.status?.message}>
              {(a) => (
                <Select {...a} {...register('status')}>
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {projectStatus[s].label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Progress (%)" error={e.progress?.message}>
              {(a) => <Input {...a} {...register('progress', { valueAsNumber: true })} type="number" min={0} max={100} />}
            </Field>
          </>
        )}
      </form>
    </Modal>
  );
}
