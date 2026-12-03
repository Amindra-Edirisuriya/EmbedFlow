import { useNavigate } from 'react-router-dom';
import { ExternalLink, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import type { Project } from '@/types';
import { timeAgo } from '@/utils/format';
import { projectStatus } from '@/utils/labels';
import { DemoBadge, StatusBadge } from '@/components/common/Badge';
import { Dropdown } from '@/components/common/Dropdown';
import { ProgressBar } from '@/components/common/Progress';
import { Table, Td, Th, THead, Tr } from '@/components/common/Table';

export function ProjectsTable({ projects, onEdit, onDelete, showProgress = true }: { projects: Project[]; onEdit?: (p: Project) => void; onDelete?: (p: Project) => void; showProgress?: boolean }) {
  const navigate = useNavigate();
  return (
    <Table minWidth={820}>
      <THead>
        <Th>Project</Th>
        <Th>Type</Th>
        <Th>Microcontroller</Th>
        <Th>Status</Th>
        {showProgress && <Th className="w-40">Progress</Th>}
        <Th>Last updated</Th>
        <Th className="w-12 text-right">
          <span className="sr-only">Actions</span>
        </Th>
      </THead>
      <tbody>
        {projects.map((p) => (
          <Tr key={p._id} interactive onClick={() => navigate(`/projects/${p._id}`)}>
            <Td>
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 min-w-9 items-center justify-center rounded border border-line bg-surface-2 px-1 font-mono text-[10px] text-fg-muted">{p.key}</span>
                <span className="font-medium">{p.name}</span>
                {p.isDemo && <DemoBadge />}
              </div>
            </Td>
            <Td className="text-fg-muted">{p.category}</Td>
            <Td>
              <span className="font-mono text-xs">{p.microcontroller}</span>
            </Td>
            <Td>
              <StatusBadge meta={projectStatus[p.status]} />
            </Td>
            {showProgress && (
              <Td>
                <div className="flex items-center gap-2">
                  <ProgressBar value={p.progress} tone={p.progress >= 100 ? 'success' : 'primary'} label={`${p.name} progress`} />
                  <span className="w-8 text-right text-xs text-fg-muted tabular-nums">{p.progress}%</span>
                </div>
              </Td>
            )}
            <Td className="whitespace-nowrap text-fg-muted">{timeAgo(p.updatedAt)}</Td>
            <Td className="text-right" onClick={(e) => e.stopPropagation()}>
              <Dropdown
                label={`Actions for ${p.name}`}
                items={[
                  { label: 'Open workspace', icon: <ExternalLink />, onSelect: () => navigate(`/projects/${p._id}`) },
                  ...(onEdit ? [{ label: 'Edit project', icon: <Pencil />, onSelect: () => onEdit(p) }] : []),
                  ...(onDelete ? [{ label: 'Delete project', icon: <Trash2 />, danger: true, onSelect: () => onDelete(p) }] : []),
                ]}
                trigger={({ toggle, open }) => (
                  <button onClick={toggle} aria-expanded={open} aria-label={`Actions for ${p.name}`} className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg">
                    <MoreHorizontal className="size-4" />
                  </button>
                )}
              />
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
