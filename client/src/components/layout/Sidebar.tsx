import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { useAuth } from '@/features/auth/context';
import { notificationsService } from '@/services/notifications.service';
import { qk } from '@/services/queryKeys';
import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';
import { Logo } from './Logo';
import { NAV_GROUPS } from './navigation';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onToggle, mobile, onNavigate }: SidebarProps) {
  const { user } = useAuth();
  const unread = useQuery({ queryKey: qk.unread, queryFn: notificationsService.unreadCount, refetchInterval: 30_000 });
  const isCollapsed = collapsed && !mobile;

  return (
    <aside className={cn('flex h-full flex-col border-r border-line bg-surface', mobile ? 'w-72' : isCollapsed ? 'w-[60px]' : 'w-60', 'transition-[width] duration-200')} aria-label="Primary">
      <div className={cn('flex h-14 shrink-0 items-center border-b border-line', isCollapsed ? 'justify-center px-0' : 'justify-between px-4')}>
        <Logo collapsed={isCollapsed} />
        {mobile && (
          <button onClick={onNavigate} className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-2" aria-label="Close navigation">
            <X className="size-4" />
          </button>
        )}
      </div>

      <nav className="ef-scroll flex-1 overflow-x-hidden overflow-y-auto px-2 py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4 last:mb-0">
            {isCollapsed ? <div className="mx-auto mb-2 h-px w-6 bg-line" /> : <p className="mb-1 px-2.5 text-[10px] font-semibold tracking-wider text-fg-subtle uppercase">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const badge = item.to === '/notifications' && (unread.data ?? 0) > 0 ? unread.data : undefined;
                return (
                  <li key={item.to} className="group/item relative">
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      aria-label={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'relative flex h-8 items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors',
                          isCollapsed ? 'justify-center px-0' : 'px-2.5',
                          isActive ? 'bg-primary-soft text-primary' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !isCollapsed && <span className="absolute top-1.5 bottom-1.5 -left-2 w-0.5 rounded-r bg-primary" />}
                          <item.icon className="size-4 shrink-0" />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                          {badge !== undefined &&
                            (isCollapsed ? (
                              <span className="absolute top-1 right-2.5 size-1.5 rounded-full bg-primary" />
                            ) : (
                              <span className="ml-auto rounded bg-primary px-1.5 text-[10px] leading-4 font-semibold text-white tabular-nums">{badge}</span>
                            ))}
                        </>
                      )}
                    </NavLink>
                    {isCollapsed && (
                      <span role="tooltip" className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-y-1/2 rounded-md border border-line-strong bg-surface-3 px-2 py-1 text-xs whitespace-nowrap opacity-0 shadow-lg transition-opacity group-hover/item:opacity-100 group-focus-within/item:opacity-100">
                        {item.label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-2">
        {user && (
          <NavLink to="/settings" onClick={onNavigate} className={cn('flex items-center gap-2.5 rounded-md p-1.5 hover:bg-surface-2', isCollapsed && 'justify-center')} title={isCollapsed ? user.name : undefined}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-[11px] font-semibold text-primary">{initials(user.name)}</span>
            {!isCollapsed && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-medium">{user.name}</span>
                <span className="block truncate text-[11px] text-fg-subtle">{user.title}</span>
              </span>
            )}
          </NavLink>
        )}
        {!mobile && (
          <button onClick={onToggle} className={cn('mt-1 flex h-8 w-full items-center gap-2.5 rounded-md text-[12px] text-fg-subtle hover:bg-surface-2 hover:text-fg', isCollapsed ? 'justify-center' : 'px-2.5')} aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {isCollapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            {!isCollapsed && 'Collapse'}
          </button>
        )}
      </div>
    </aside>
  );
}
