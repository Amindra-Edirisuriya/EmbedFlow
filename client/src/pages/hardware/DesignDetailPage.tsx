import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Pencil, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { errorMessage } from '@/lib/api';
import { designsService } from '@/services/designs.service';
import { qk } from '@/services/queryKeys';
import { validationsService } from '@/services/validations.service';
import type { HardwareDesignDetail, ValidationType } from '@/types';
import { formatBytes, formatDate, formatDateTime, formatDuration, timeAgo } from '@/utils/format';
import { fileType, validationStatus, validationType } from '@/utils/labels';
import { Badge, DemoBadge, EngineBadge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Field, Input, Textarea } from '@/components/common/Form';
import { Modal } from '@/components/common/Modal';
import { Notice } from '@/components/common/Notice';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { FileTypeIcon } from '@/components/hardware/FileTypeIcon';
import { UploadDesignModal } from '@/components/hardware/UploadDesignModal';
import { applicableValidations } from '@/components/validation/applicable';

export default function DesignDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: qk.design(id), queryFn: () => designsService.get(id) });
  useBreadcrumbLabel(query.data?.name);
  return <QueryState query={query}>{(d) => <DesignDetail d={d} />}</QueryState>;
}

function DesignDetail({ d }: { d: HardwareDesignDetail }) {
  const [revOpen, setRevOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState(d.name);
  const [description, setDescription] = useState(d.description);
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const current = d.revisions.find((r) => r.revision === d.currentRevision);
  const revisions = [...d.revisions].reverse();

  const run = useMutation({
    mutationFn: (type: ValidationType) => validationsService.run(d._id, type),
    onSuccess: (v) => {
      qc.invalidateQueries({ queryKey: ['validations'] });
      toast.info(`${validationType[v.type].short} started`, d.name);
      navigate(`/validation/${v._id}`);
    },
    onError: (e) => toast.error('Could not start validation', errorMessage(e)),
  });
  const update = useMutation({
    mutationFn: () => designsService.update(d._id, { name: name.trim(), description: description.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['design', d._id] });
      qc.invalidateQueries({ queryKey: ['designs'] });
      toast.success('Design updated');
      setEditOpen(false);
    },
    onError: (e) => toast.error('Update failed', errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => designsService.remove(d._id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designs'] });
      toast.success('Design deleted');
      navigate('/hardware', { replace: true });
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });
  const download = async (revision: string, fileName: string) => {
    try {
      await designsService.download(d._id, revision, fileName);
    } catch (e) {
      toast.error('Download unavailable', errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader
        documentTitle={d.name}
        title={
          <span className="flex items-center gap-3">
            <FileTypeIcon type={d.fileType} />
            <span className="font-mono">{d.name}</span>
          </span>
        }
        meta={
          <>
            <StatusBadge meta={validationStatus[d.validationStatus]} pulse={d.validationStatus === 'running'} />
            {d.isDemo && <DemoBadge />}
          </>
        }
        description={d.description}
        actions={
          <>
            <Button icon={<Pencil />} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button icon={<Upload />} onClick={() => setRevOpen(true)}>
              New revision
            </Button>
            {current && (
              <Button icon={<Download />} onClick={() => download(current.revision, current.fileName)}>
                Download
              </Button>
            )}
          </>
        }
      />
      {d.isDemo && !current?.storedName && (
        <Notice tone="simulated" className="mb-4" title="Demo record">
          This design is demonstration metadata without a stored file, so downloads and integrity checks are unavailable. Upload a new revision to attach a real file.
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card>
            <CardHeader title="File metadata" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: 'File type', value: `${fileType[d.fileType].label} (${fileType[d.fileType].ext})` },
                  { label: 'Project', value: <Link to={`/projects/${d.project._id}`} className="text-primary hover:underline">{d.project.key} · {d.project.name}</Link> },
                  { label: 'Current revision', value: <span className="font-mono">{d.currentRevision}</span> },
                  { label: 'File size', value: formatBytes(current?.size ?? 0) },
                  { label: 'Uploaded by', value: current?.uploadedBy },
                  { label: 'Upload date', value: formatDateTime(current?.uploadedAt) },
                  { label: 'SHA-256', value: current?.checksum ? <span className="font-mono text-xs" title={current.checksum}>{current.checksum.slice(0, 24)}…</span> : 'Not recorded (demo record)' },
                  { label: 'Last validated', value: d.lastValidatedAt ? timeAgo(d.lastValidatedAt) : 'Never' },
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Version history" description={`${d.revisions.length} revision${d.revisions.length === 1 ? '' : 's'}`} />
            <Table minWidth={760}>
              <THead>
                <Th>Revision</Th>
                <Th>File</Th>
                <Th>Notes</Th>
                <Th>Size</Th>
                <Th>Uploaded</Th>
                <Th className="w-12">
                  <span className="sr-only">Download</span>
                </Th>
              </THead>
              <tbody>
                {revisions.map((r) => (
                  <Tr key={r._id}>
                    <Td>
                      <span className="flex items-center gap-2">
                        <span className="font-mono font-semibold">{r.revision}</span>
                        {r.revision === d.currentRevision && <Badge tone="primary">Current</Badge>}
                      </span>
                    </Td>
                    <Td className="font-mono text-xs">{r.fileName}</Td>
                    <Td className="max-w-xs text-fg-muted">{r.notes || '—'}</Td>
                    <Td className="whitespace-nowrap text-fg-muted">{formatBytes(r.size)}</Td>
                    <Td className="whitespace-nowrap text-fg-muted">
                      {r.uploadedBy} · {formatDate(r.uploadedAt)}
                    </Td>
                    <Td>
                      <button onClick={() => download(r.revision, r.fileName)} disabled={!r.storedName} className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg disabled:opacity-30" aria-label={`Download revision ${r.revision}`} title={r.storedName ? 'Download' : 'No stored file (demo record)'}>
                        <Download className="size-4" />
                      </button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Run validation" description={`On revision ${d.currentRevision}`} icon={<ShieldCheck />} />
            <CardBody className="space-y-2">
              {applicableValidations(d.fileType).map((t) => (
                <button key={t} onClick={() => run.mutate(t)} disabled={run.isPending || d.validationStatus === 'running'} className="flex w-full items-start justify-between gap-3 rounded-md border border-line p-3 text-left hover:border-primary/60 hover:bg-surface-2/50 disabled:opacity-50">
                  <span>
                    <span className="block text-[13px] font-medium">{validationType[t].label}</span>
                    <span className="block text-xs text-fg-subtle">{validationType[t].description}</span>
                  </span>
                  <EngineBadge engine={t === 'integrity' ? 'local' : 'simulated'} />
                </button>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Validation history" actions={<Link to={`/validation?design=${d._id}&project=${d.project._id}`} className="text-xs font-medium text-primary hover:underline">Open validation</Link>} />
            {d.validations.length ? (
              <ul className="divide-y divide-line">
                {d.validations.map((v) => (
                  <li key={v._id}>
                    <Link to={`/validation/${v._id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-2/50">
                      <span>
                        <span className="block text-[13px] font-medium">
                          {validationType[v.type].short} · rev {v.revision}
                        </span>
                        <span className="block text-[11px] text-fg-subtle">
                          {v.errorCount}E / {v.warningCount}W · {formatDuration(v.durationMs)} · {timeAgo(v.createdAt)}
                        </span>
                      </span>
                      <StatusBadge meta={validationStatus[v.status]} pulse={v.status === 'running'} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Not validated yet" description="Run a check to see results here." />
            )}
          </Card>
          <Card className="border-danger/30">
            <CardBody className="flex items-center justify-between gap-3">
              <p className="text-xs text-fg-muted">Delete this design and all revisions.</p>
              <Button variant="danger" size="xs" icon={<Trash2 />} onClick={() => setConfirm(true)}>
                Delete
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>

      <UploadDesignModal open={revOpen} onClose={() => setRevOpen(false)} design={d} />
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit design"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={update.isPending} disabled={!name.trim()} onClick={() => update.mutate()}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Display name" required error={!name.trim() ? 'Name is required' : undefined}>
            {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Description">
            {(a) => <Textarea {...a} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
        </div>
      </Modal>
      <ConfirmDialog open={confirm} title="Delete design?" message={`"${d.name}" and its stored files will be permanently deleted.`} loading={remove.isPending} onConfirm={() => remove.mutate()} onClose={() => setConfirm(false)} />
    </>
  );
}
