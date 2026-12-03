import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, LayoutGrid, List, Plus } from 'lucide-react';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/features/toast/context';
import { useDebounce } from '@/hooks/useDebounce';
import { errorMessage } from '@/lib/api';
import { projectsService, type ProjectFilters } from '@/services/projects.service';
import { qk } from '@/services/queryKeys';
import { PROJECT_CATEGORIES, PROJECT_STATUSES, type Project } from '@/types';
import { projectStatus } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FilterBar, SearchInput } from '@/components/common/FilterBar';
import { Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '@/components/common/States';
import { Segmented } from '@/components/common/Tabs';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { ProjectFormModal } from '@/components/projects/ProjectFormModal';
import { ProjectsTable } from '@/components/projects/ProjectsTable';

export default function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const debounced = useDebounce(search.trim());
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  const sort = (params.get('sort') ?? 'updated') as NonNullable<ProjectFilters['sort']>;
  const view = (params.get('view') ?? localStorage.getItem('ef-project-view') ?? user?.preferences.defaultProjectView ?? 'grid') as 'grid' | 'table';
  const creating = params.get('new') === '1';
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const qc = useQueryClient();
  const toast = useToast();

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const filters: ProjectFilters = { search: debounced || undefined, category: category || undefined, status: status || undefined, sort };
  const query = useQuery({ queryKey: qk.projects(filters), queryFn: () => projectsService.list(filters), placeholderData: (prev) => prev });

  const remove = useMutation({
    mutationFn: (id: string) => projectsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Project deleted', deleting?.name);
      setDeleting(null);
    },
    onError: (err) => toast.error('Could not delete project', errorMessage(err)),
  });

  const hasFilters = !!(debounced || category || status);
  return (
    <>
      <PageHeader
        title="My Projects"
        description="Embedded hardware and firmware projects, their platforms and delivery status."
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setParam('new', '1')}>
            New project
          </Button>
        }
      />
      <FilterBar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, description or MCU" className="sm:w-80" />
        <Select aria-label="Filter by category" value={category} onChange={(e) => setParam('category', e.target.value)} className="sm:w-44">
          <option value="">All categories</option>
          {PROJECT_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setParam('status', e.target.value)} className="sm:w-40">
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {projectStatus[s].label}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort projects" value={sort} onChange={(e) => setParam('sort', e.target.value)} className="sm:w-44">
          <option value="updated">Recently updated</option>
          <option value="created">Recently created</option>
          <option value="name">Name (A–Z)</option>
          <option value="progress">Progress (high–low)</option>
          <option value="target">Target date (soonest)</option>
        </Select>
        <div className="sm:ml-auto">
          <Segmented
            label="Project view"
            value={view}
            onChange={(v) => {
              localStorage.setItem('ef-project-view', v);
              setParam('view', v);
            }}
            options={[
              { id: 'grid', label: 'Card view', icon: <LayoutGrid /> },
              { id: 'table', label: 'Table view', icon: <List /> },
            ]}
          />
        </div>
      </FilterBar>

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : !query.data?.length ? (
        <Card>
          <EmptyState
            icon={<FolderKanban />}
            title={hasFilters ? 'No projects match your filters' : 'No projects yet'}
            description={hasFilters ? 'Try a different search or clear the filters.' : 'Create a project to manage its hardware, firmware, tests and pipelines.'}
            action={
              hasFilters ? (
                <Button
                  onClick={() => {
                    setSearch('');
                    setParams({}, { replace: true });
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button variant="primary" icon={<Plus />} onClick={() => setParam('new', '1')}>
                  New project
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <>
          <p className="mb-2 text-xs text-fg-subtle">
            {query.data.length} project{query.data.length === 1 ? '' : 's'}
          </p>
          {view === 'grid' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {query.data.map((p) => (
                <ProjectCard key={p._id} project={p} />
              ))}
            </div>
          ) : (
            <Card>
              <ProjectsTable projects={query.data} onEdit={setEditing} onDelete={setDeleting} />
            </Card>
          )}
        </>
      )}

      <ProjectFormModal open={creating} onClose={() => setParam('new', '')} />
      <ProjectFormModal open={!!editing} onClose={() => setEditing(null)} project={editing ?? undefined} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete project?"
        message={`"${deleting?.name}" and all of its designs, validations, BOM lines, firmware builds, tests and activity will be permanently deleted.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
