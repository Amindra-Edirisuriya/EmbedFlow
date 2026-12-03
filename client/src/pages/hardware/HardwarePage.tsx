import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, Download, Eye, MoreHorizontal, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { useDebounce } from '@/hooks/useDebounce';
import { errorMessage } from '@/lib/api';
import { designsService } from '@/services/designs.service';
import { projectsService } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { DESIGN_FILE_TYPES, type HardwareDesign } from '@/types';
import { formatBytes, formatDate } from '@/utils/format';
import { fileType, validationStatus } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { Dropdown } from '@/components/common/Dropdown';
import { FilterBar, SearchInput } from '@/components/common/FilterBar';
import { Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';
import { FileTypeIcon } from '@/components/hardware/FileTypeIcon';
import { UploadDesignModal } from '@/components/hardware/UploadDesignModal';

export default function HardwarePage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim());
  const project = params.get('project') ?? '';
  const type = params.get('type') ?? '';
  const status = params.get('status') ?? '';
  const uploading = params.get('upload') === '1';
  const [deleting, setDeleting] = useState<HardwareDesign | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const filters = { project: project || undefined, fileType: type || undefined, status: status || undefined, search: debounced || undefined };
  const projects = useQuery({ queryKey: qk.projects({ sort: 'name' }), queryFn: () => projectsService.list({ sort: 'name' }) });
  const designs = useQuery({ queryKey: qk.designs(filters), queryFn: () => designsService.list(filters), placeholderData: (p) => p });
  const remove = useMutation({
    mutationFn: (id: string) => designsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designs'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Design deleted', deleting?.name);
      setDeleting(null);
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const download = async (d: HardwareDesign) => {
    const rev = d.revisions.find((r) => r.revision === d.currentRevision);
    try {
      await designsService.download(d._id, d.currentRevision, rev?.fileName ?? d.name);
    } catch (e) {
      toast.error('Download unavailable', errorMessage(e));
    }
  };

  const counts = DESIGN_FILE_TYPES.map((t) => ({ t, n: designs.data?.filter((d) => d.fileType === t).length ?? 0 }));

  return (
    <>
      <PageHeader
        title="Hardware Designs"
        description="KiCad schematics and PCB layouts, project files and supporting documents with revision history and validation status."
        actions={
          <Button variant="primary" icon={<Upload />} onClick={() => setParam('upload', '1')}>
            Upload design
          </Button>
        }
      />
      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search file names" className="sm:w-72" />
        <Select aria-label="Filter by project" value={project} onChange={(e) => setParam('project', e.target.value)} className="sm:w-56">
          <option value="">All projects</option>
          {projects.data?.map((p) => (
            <option key={p._id} value={p._id}>
              {p.key} · {p.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Filter by file type" value={type} onChange={(e) => setParam('type', e.target.value)} className="sm:w-44">
          <option value="">All file types</option>
          {DESIGN_FILE_TYPES.map((t) => (
            <option key={t} value={t}>
              {fileType[t].label}
            </option>
          ))}
        </Select>
        <Select aria-label="Filter by validation status" value={status} onChange={(e) => setParam('status', e.target.value)} className="sm:w-44">
          <option value="">Any validation status</option>
          {(['passed', 'warnings', 'failed', 'not_run'] as const).map((s) => (
            <option key={s} value={s}>
              {validationStatus[s].label}
            </option>
          ))}
        </Select>
      </FilterBar>

      {designs.data && designs.data.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {counts
            .filter((c) => c.n > 0)
            .map((c) => (
              <button key={c.t} onClick={() => setParam('type', type === c.t ? '' : c.t)} className={`flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs ${type === c.t ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-fg-muted hover:border-line-strong'}`}>
                {fileType[c.t].label}
                <span className="tabular-nums">{c.n}</span>
              </button>
            ))}
        </div>
      )}

      <Card>
        {designs.isLoading ? (
          <LoadingState />
        ) : designs.isError ? (
          <ErrorState error={designs.error} onRetry={() => designs.refetch()} />
        ) : !designs.data?.length ? (
          <EmptyState
            icon={<Cpu />}
            title={project || type || status || debounced ? 'No designs match your filters' : 'No design files yet'}
            description="Upload a KiCad schematic (.kicad_sch), PCB (.kicad_pcb), project file, PDF, image or BOM CSV."
            action={
              <Button variant="primary" icon={<Upload />} onClick={() => setParam('upload', '1')}>
                Upload design
              </Button>
            }
          />
        ) : (
          <Table minWidth={980}>
            <THead>
              <Th>File name</Th>
              <Th>File type</Th>
              <Th>Project</Th>
              <Th>Revision</Th>
              <Th>Uploaded by</Th>
              <Th>Upload date</Th>
              <Th>Validation</Th>
              <Th className="w-12">
                <span className="sr-only">Actions</span>
              </Th>
            </THead>
            <tbody>
              {designs.data.map((d) => {
                const rev = d.revisions.find((r) => r.revision === d.currentRevision) ?? d.revisions[d.revisions.length - 1];
                return (
                  <Tr key={d._id} interactive onClick={() => navigate(`/hardware/${d._id}`)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <FileTypeIcon type={d.fileType} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-mono text-[12px] font-medium">
                            {d.name} {d.isDemo && <DemoBadge />}
                          </p>
                          <p className="text-[11px] text-fg-subtle">
                            {formatBytes(rev?.size ?? 0)} · {d.revisions.length} revision{d.revisions.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td className="text-fg-muted">{fileType[d.fileType].label}</Td>
                    <Td>
                      <Link to={`/projects/${d.project._id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-xs hover:text-primary">
                        {d.project.key}
                      </Link>
                    </Td>
                    <Td className="font-mono">{d.currentRevision}</Td>
                    <Td className="text-fg-muted">{rev?.uploadedBy}</Td>
                    <Td className="whitespace-nowrap text-fg-muted">{formatDate(rev?.uploadedAt)}</Td>
                    <Td>
                      <StatusBadge meta={validationStatus[d.validationStatus]} pulse={d.validationStatus === 'running'} />
                    </Td>
                    <Td onClick={(e) => e.stopPropagation()}>
                      <Dropdown
                        label={`Actions for ${d.name}`}
                        items={[
                          { label: 'View details', icon: <Eye />, onSelect: () => navigate(`/hardware/${d._id}`) },
                          { label: 'Validate', icon: <ShieldCheck />, onSelect: () => navigate(`/validation?project=${d.project._id}&design=${d._id}`) },
                          { label: 'Download', icon: <Download />, onSelect: () => download(d) },
                          { label: 'Delete', icon: <Trash2 />, danger: true, onSelect: () => setDeleting(d) },
                        ]}
                        trigger={({ toggle, open }) => (
                          <button onClick={toggle} aria-expanded={open} aria-label={`Actions for ${d.name}`} className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg">
                            <MoreHorizontal className="size-4" />
                          </button>
                        )}
                      />
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <UploadDesignModal open={uploading} onClose={() => setParam('upload', '')} defaultProjectId={project || undefined} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete design?"
        message={`"${deleting?.name}", all ${deleting?.revisions.length ?? 0} revisions and their validation history will be permanently deleted.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
