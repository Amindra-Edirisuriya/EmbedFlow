import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, CheckCheck, CircleCheck, CircleX, FolderKanban, Mail, MailOpen, Rocket, ShieldCheck, Trash2, Workflow } from 'lucide-react';
import { useToast } from '@/features/toast/context';
import { errorMessage } from '@/lib/api';
import { notificationsService } from '@/services/notifications.service';
import { qk } from '@/services/queryKeys';
import { NOTIFICATION_TYPES, type AppNotification, type NotificationType } from '@/types';
import { formatDateTime, timeAgo } from '@/utils/format';
import { notificationType } from '@/utils/labels';
import { cn } from '@/utils/cn';
import { Button, IconButton } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { DemoBadge } from '@/components/common/Badge';
import { FilterBar } from '@/components/common/FilterBar';
import { Select } from '@/components/common/Form';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States';
import { Segmented } from '@/components/common/Tabs';

const ICONS: Record<NotificationType, React.ReactNode> = {
  build_success: <CircleCheck />,
  build_failure: <CircleX />,
  validation_complete: <ShieldCheck />,
  project_update: <FolderKanban />,
  pipeline_status: <Workflow />,
  deployment: <Rocket />,
};
const TONES: Record<string, string> = {
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  primary: 'bg-primary-soft text-primary',
  violet: 'bg-violet-soft text-violet',
  warning: 'bg-warning-soft text-warning',
};

type ReadFilter = 'all' | 'unread' | 'read';

export default function NotificationsPage() {
  const [params, setParams] = useSearchParams();
  const type = params.get('type') ?? '';
  const readFilter = (params.get('show') ?? 'all') as ReadFilter;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v && v !== 'all') next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const filters = { type: type || undefined, read: readFilter === 'all' ? undefined : readFilter === 'read' ? ('true' as const) : ('false' as const) };
  const q = useQuery({ queryKey: qk.notifications(filters), queryFn: () => notificationsService.list(filters) });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['notifications'] });

  const setRead = useMutation({
    mutationFn: ({ id, read }: { id: string; read: boolean }) => notificationsService.setRead(id, read),
    onSuccess: invalidate,
    onError: (e) => toast.error('Update failed', errorMessage(e)),
  });
  const readAll = useMutation({
    mutationFn: notificationsService.readAll,
    onSuccess: (r) => {
      invalidate();
      toast.success('All caught up', `${r.updated} notification${r.updated === 1 ? '' : 's'} marked as read`);
    },
    onError: (e) => toast.error('Update failed', errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => notificationsService.remove(id),
    onSuccess: invalidate,
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const open = (n: AppNotification) => {
    if (!n.read) setRead.mutate({ id: n._id, read: true });
    if (n.link) navigate(n.link);
  };

  const unread = q.data?.unread ?? 0;
  const items = q.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread notification${unread === 1 ? '' : 's'}` : 'You are all caught up.'}
        actions={
          <Button icon={<CheckCheck />} disabled={!unread} loading={readAll.isPending} onClick={() => readAll.mutate()}>
            Mark all as read
          </Button>
        }
      />

      <FilterBar>
        <Segmented<ReadFilter>
          label="Read state"
          value={readFilter}
          onChange={(v) => setParam('show', v)}
          options={[
            { id: 'all', label: 'All' },
            { id: 'unread', label: 'Unread' },
            { id: 'read', label: 'Read' },
          ]}
        />
        <Select aria-label="Filter by type" value={type} onChange={(e) => setParam('type', e.target.value)} className="sm:w-52">
          <option value="">All types</option>
          {NOTIFICATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {notificationType[t].label}
            </option>
          ))}
        </Select>
      </FilterBar>

      <Card>
        {q.isLoading ? (
          <LoadingState />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !items.length ? (
          <EmptyState
            icon={type || readFilter !== 'all' ? <BellOff /> : <Bell />}
            title={readFilter === 'unread' ? 'No unread notifications' : 'No notifications'}
            description={type || readFilter !== 'all' ? 'Try clearing the filters.' : 'Build, validation, pipeline and project events will show up here.'}
          />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const meta = notificationType[n.type];
              return (
                <li key={n._id} className={cn('group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-2/40', !n.read && 'bg-primary-soft/20')}>
                  <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md [&_svg]:size-4', TONES[meta.tone])} aria-hidden>
                    {ICONS[n.type]}
                  </span>
                  <button onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                    <span className="flex flex-wrap items-center gap-2">
                      {!n.read && <span className="size-2 rounded-full bg-primary" aria-label="Unread" />}
                      <span className={cn('text-[13px]', n.read ? 'text-fg-muted' : 'font-semibold')}>{n.title}</span>
                      {n.isDemo && <DemoBadge />}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-fg-muted">{n.message}</span>
                    <span className="mt-1 block text-[11px] text-fg-subtle" title={formatDateTime(n.createdAt)}>
                      {meta.label} · {timeAgo(n.createdAt)}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-60 sm:group-hover:opacity-100">
                    <IconButton label={n.read ? 'Mark as unread' : 'Mark as read'} onClick={() => setRead.mutate({ id: n._id, read: !n.read })}>
                      {n.read ? <Mail /> : <MailOpen />}
                    </IconButton>
                    <IconButton label="Delete notification" onClick={() => remove.mutate(n._id)} className="hover:text-danger">
                      <Trash2 />
                    </IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
