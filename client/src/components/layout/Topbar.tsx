import { Fragment, useContext } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, LogOut, Menu, Moon, Settings, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/features/auth/context';
import { useThemeSync } from '@/features/theme/useThemeSync';
import { initials } from '@/utils/format';
import { Dropdown } from '@/components/common/Dropdown';
import { IconButton } from '@/components/common/Button';
import { BreadcrumbContext } from './breadcrumbs';
import { GlobalSearch } from './GlobalSearch';
import { NotificationBell } from './NotificationBell';
import { ALL_NAV, SEGMENT_LABELS } from './navigation';

function useCrumbs() {
  const { pathname } = useLocation();
  const { label } = useContext(BreadcrumbContext);
  const segments = pathname.split('/').filter(Boolean);
  const crumbs: { label: string; to: string }[] = [];
  segments.forEach((seg, i) => {
    const to = `/${segments.slice(0, i + 1).join('/')}`;
    const nav = ALL_NAV.find((n) => n.to === to);
    const isLast = i === segments.length - 1;
    const text = nav?.label ?? SEGMENT_LABELS[seg] ?? (isLast && label ? label : /^[a-f0-9]{24}$/.test(seg) ? 'Details' : seg);
    crumbs.push({ label: text, to });
  });
  return crumbs;
}

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const { user, logout } = useAuth();
  const { resolved, toggle } = useThemeSync();
  const navigate = useNavigate();
  const crumbs = useCrumbs();

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-bg/70 lg:px-6">
      <IconButton label="Open navigation" className="lg:hidden" onClick={onOpenMobileNav}>
        <Menu />
      </IconButton>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
        <ol className="flex items-center gap-1 text-[13px]">
          <li>
            <Link to="/dashboard" className="text-fg-subtle hover:text-fg">
              EmbedFlow
            </Link>
          </li>
          {crumbs.map((c, i) => (
            <Fragment key={c.to}>
              <ChevronRight className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
              <li className="min-w-0">
                {i === crumbs.length - 1 ? (
                  <span aria-current="page" className="block max-w-[260px] truncate font-medium text-fg">
                    {c.label}
                  </span>
                ) : (
                  <Link to={c.to} className="block max-w-[180px] truncate text-fg-subtle hover:text-fg">
                    {c.label}
                  </Link>
                )}
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>

      <div className="flex flex-1 justify-end md:justify-center">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-1">
        <IconButton label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
          {resolved === 'dark' ? <Sun /> : <Moon />}
        </IconButton>
        <NotificationBell />
        {user && (
          <Dropdown
            label="User menu"
            header={
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">{user.name}</p>
                <p className="truncate text-xs text-fg-subtle">{user.email}</p>
              </div>
            }
            items={[
              { label: 'Profile', icon: <UserIcon />, onSelect: () => navigate('/settings?tab=profile') },
              { label: 'Settings', icon: <Settings />, onSelect: () => navigate('/settings') },
              {
                label: 'Sign out',
                icon: <LogOut />,
                danger: true,
                onSelect: () => {
                  logout();
                  navigate('/login', { replace: true });
                },
              },
            ]}
            trigger={({ toggle: t, open }) => (
              <button onClick={t} aria-haspopup="menu" aria-expanded={open} aria-label="Open user menu" className="ml-1 flex size-8 items-center justify-center rounded-md bg-primary/15 text-[11px] font-semibold text-primary ring-primary/40 hover:ring-2">
                {initials(user.name)}
              </button>
            )}
          />
        )}
      </div>
    </header>
  );
}
