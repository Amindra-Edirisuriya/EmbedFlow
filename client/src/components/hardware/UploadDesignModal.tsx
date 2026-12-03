import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/features/toast/context';
import { errorMessage } from '@/lib/api';
import { designsService } from '@/services/designs.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import type { HardwareDesign } from '@/types';
import { fileType } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Field, Input, Select, Textarea } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';
import { ProgressBar } from '@/components/common/Progress';
import { Dropzone } from './Dropzone';
import { EXTENSIONS_BY_TYPE } from './fileRules';

interface Props {
  open: boolean;
  onClose: () => void;
  /** When set, uploads a new revision of this design instead of creating a design. */
  design?: HardwareDesign;
  defaultProjectId?: string;
}

/** Form state lives in UploadForm, which mounts fresh each time the modal opens. */
export function UploadDesignModal(props: Props) {
  return props.open ? <UploadForm {...props} /> : null;
}

function UploadForm({ open, onClose, design, defaultProjectId }: Props) {
  const isRevision = !!design;
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState(defaultProjectId ?? '');
  const [name, setName] = useState('');
  const [revision, setRevision] = useState('');
  const [notes, setNotes] = useState('');
  const [description, setDescription] = useState('');
  const [progress, setProgress] = useState(0);
  const [projectError, setProjectError] = useState<string | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }), enabled: open && !isRevision });

  const accept = isRevision ? EXTENSIONS_BY_TYPE[design.fileType] : undefined;

  const mutation = useMutation({
    mutationFn: () => {
      const input = { file: file!, projectId, name: name.trim() || undefined, description: description.trim() || undefined, revision: revision.trim() || undefined, notes: notes.trim() || undefined };
      return isRevision ? designsService.uploadRevision(design._id, input, setProgress) : designsService.upload(input, setProgress);
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['designs'] });
      qc.invalidateQueries({ queryKey: ['design', d._id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['project'] });
      toast.success(isRevision ? `Revision ${d.currentRevision} uploaded` : 'Design uploaded', d.name);
      onClose();
      if (!isRevision) navigate(`/hardware/${d._id}`);
    },
    onError: (err) => toast.error('Upload failed', errorMessage(err)),
  });

  const submit = () => {
    if (!isRevision && !projectId) {
      setProjectError('Select a project');
      return;
    }
    if (!file) {
      setFileError('Choose a file to upload');
      return;
    }
    if (fileError) return;
    mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={() => !mutation.isPending && onClose()}
      size="md"
      title={isRevision ? `Upload new revision` : 'Upload design file'}
      description={isRevision ? `${design.name} · current revision ${design.currentRevision}. The file must be a ${fileType[design.fileType].label}.` : 'KiCad schematics and PCBs, project files, PDFs, images and BOM CSV exports.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} loading={mutation.isPending}>
            Upload
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!isRevision && (
          <Field label="Project" required error={projectError ?? undefined}>
            {(a) => (
              <Select
                {...a}
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setProjectError(null);
                }}
              >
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
        <Dropzone
          file={file}
          error={fileError}
          accept={accept}
          disabled={mutation.isPending}
          onFile={(f, err) => {
            setFile(f);
            setFileError(err);
          }}
        />
        {mutation.isPending && (
          <div>
            <div className="mb-1 flex justify-between text-xs text-fg-muted">
              <span>Uploading…</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <ProgressBar value={progress} label="Upload progress" />
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!isRevision && (
            <Field label="Display name" hint="Defaults to the file name">
              {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. sensor-node.kicad_sch" />}
            </Field>
          )}
          <Field label="Revision" hint={isRevision ? 'Leave blank for the next revision' : 'Defaults to A'}>
            {(a) => <Input {...a} value={revision} maxLength={12} onChange={(e) => setRevision(e.target.value)} placeholder={isRevision ? 'auto' : 'A'} />}
          </Field>
        </div>
        {!isRevision && (
          <Field label="Description">
            {(a) => <Textarea {...a} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What this file contains" />}
          </Field>
        )}
        <Field label="Revision notes">
          {(a) => <Input {...a} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Rerouted 3V3, added TVS diode" />}
        </Field>
      </div>
    </Modal>
  );
}
