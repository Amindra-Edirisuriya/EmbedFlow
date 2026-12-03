import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { BreadcrumbContext } from './breadcrumbs';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

const COLLAPSE_KEY = 'ef-sidebar-collapsed';

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [crumbLabel, setCrumbLabel] = useState<string | null>(null);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { pathname } = useLocation();

  // Close the drawer on navigation (state derived during render rather than in an effect)
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }
  const drawerOpen = mobileOpen && !isDesktop;
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      return !c;
    });
  const crumbCtx = useMemo(() => ({ label: crumbLabel, setLabel: setCrumbLabel }), [crumbLabel]);

  return (
    <BreadcrumbContext.Provider value={crumbCtx}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded focus:bg-primary focus:px-3 focus:py-1.5 focus:text-white">
        Skip to content
      </a>
      <div className="flex h-full">
        <div className="sticky top-0 hidden h-screen lg:block">
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </div>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={() => setMobileOpen(false)} aria-hidden />
            <div className="relative h-full w-fit animate-slide-in-left" role="dialog" aria-modal="true" aria-label="Navigation">
              <Sidebar collapsed={false} onToggle={toggle} mobile onNavigate={() => setMobileOpen(false)} />
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
          <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </BreadcrumbContext.Provider>
  );
}
