import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useOnClickOutside } from '@/hooks/useOnClickOutside';
import { notificationsService } from '@/services/notifications.service';
import { qk } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { timeAgo } from '@/utils/format';
import { notificationType } from '@/utils/labels';
import { Spinner } from '@/components/common/States';

const dot = { success: 'bg-success', danger: 'bg-danger', info: 'bg-info', primary: 'bg-primary', violet: 'bg-violet', warning: 'bg-warning', neutral: 'bg-fg-subtle' };

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOnClickOutside(ref, close, open);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const unread = useQuery({ queryKey: qk.unread, queryFn: notificationsService.unreadCount, refetchInterval: 30_000 });
  const list = useQuery({ queryKey: qk.notifications({ preview: true }), queryFn: () => notificationsService.list(), enabled: open });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const readAll = useMutation({ mutationFn: notificationsService.readAll, onSuccess: invalidate });
  const markRead = useMutation({ mutationFn: (id: string) => notificationsService.setRead(id, true), onSuccess: invalidate });
  const count = unread.data ?? 0;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg"
        aria-label={`Notifications${count ? `, ${count} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="size-4" />
        {count > 0 && <span className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white tabular-nums">{count > 9 ? '9+' : count}</span>}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-40 mt-1.5 w-[min(380px,calc(100vw-1.5rem))] animate-fade-in overflow-hidden rounded-lg border border-line-strong bg-surface shadow-xl shadow-black/30">
          <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
            <p className="text-sm font-semibold">Notifications</p>
            <button onClick={() => readAll.mutate()} disabled={count === 0 || readAll.isPending} className="flex items-center gap-1 text-xs text-primary hover:underline disabled:text-fg-subtle disabled:no-underline">
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          </div>
          <ul className="ef-scroll max-h-96 overflow-y-auto">
            {list.isLoading && (
              <li className="flex justify-center py-8">
                <Spinner />
              </li>
            )}
            {list.data?.items.length === 0 && <li className="py-8 text-center text-[13px] text-fg-subtle">You're all caught up</li>}
            {list.data?.items.slice(0, 8).map((n) => (
              <li key={n._id} className="border-b border-line last:border-0">
                <button
                  onClick={() => {
                    if (!n.read) markRead.mutate(n._id);
                    setOpen(false);
                    if (n.link) navigate(n.link);
                  }}
                  className={cn('flex w-full gap-3 px-3.5 py-2.5 text-left hover:bg-surface-2/60', !n.read && 'bg-primary-soft/40')}
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : dot[notificationType[n.type].tone])} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{n.title}</span>
                    {n.message && <span className="line-clamp-2 block text-xs text-fg-subtle">{n.message}</span>}
                    <span className="mt-0.5 block text-[11px] text-fg-subtle">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line py-2 text-center text-xs font-medium text-primary hover:bg-surface-2/60">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
