import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Boxes, Cpu, FolderKanban, GitBranch, ListChecks, Activity as FwIcon, Search } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { dashboardService } from '@/services/dashboard.service';
import { qk } from '@/services/queryKeys';
import type { SearchResult } from '@/types';
import { cn } from '@/utils/cn';
import { Spinner } from '@/components/common/States';
import { ALL_NAV } from './navigation';

const KIND_ICON: Record<SearchResult['kind'], typeof Cpu> = { project: FolderKanban, design: Cpu, component: Boxes, firmware: FwIcon, test: ListChecks, pipeline: GitBranch };

/** Global search / command palette (Ctrl+K). Searches records via the API and pages locally. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const debounced = useDebounce(q.trim(), 250);
  const navigate = useNavigate();

  const results = useQuery({ queryKey: qk.search(debounced), queryFn: () => dashboardService.search(debounced), enabled: open && debounced.length >= 2 });
  const pages = ALL_NAV.filter((n) => debounced.length > 0 && n.label.toLowerCase().includes(debounced.toLowerCase())).map((n) => ({ kind: 'page' as const, id: n.to, title: n.label, subtitle: 'Go to page', link: n.to, icon: n.icon }));
  const records = (results.data ?? []).map((r) => ({ ...r, icon: KIND_ICON[r.kind] }));
  const items = [...pages, ...records];

  const openPalette = () => {
    setQ('');
    setActive(0);
    setOpen(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);


  const go = (link: string) => {
    setOpen(false);
    navigate(link);
  };

  return (
    <>
      <button
        onClick={openPalette}
        className="flex h-8 w-8 items-center justify-center gap-2 rounded-md border sm:w-full sm:max-w-sm sm:justify-start border-line bg-surface-2/60 px-2.5 text-[13px] text-fg-subtle transition-colors hover:border-line-strong hover:text-fg-muted"
        aria-label="Search EmbedFlow"
      >
        <Search className="size-4" />
        <span className="hidden flex-1 truncate text-left sm:block">Search projects, parts, firmware…</span>
        <kbd className="hidden rounded border border-line-strong bg-surface px-1.5 font-mono text-[10px] sm:inline">Ctrl K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <div className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]" onClick={() => setOpen(false)} aria-hidden />
          <div role="dialog" aria-modal="true" aria-label="Search" className="relative w-full max-w-xl animate-slide-up overflow-hidden rounded-xl border border-line-strong bg-surface shadow-2xl shadow-black/40">
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search className="size-4 text-fg-subtle" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, items.length - 1));
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  }
                  if (e.key === 'Enter' && items[active]) go(items[active].link);
                }}
                placeholder="Search projects, designs, components, firmware…"
                className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-subtle"
                aria-label="Search query"
                role="combobox"
                aria-expanded={items.length > 0}
                aria-controls="global-search-results"
              />
              {results.isFetching && <Spinner />}
            </div>
            <ul id="global-search-results" role="listbox" className="ef-scroll max-h-[50vh] overflow-y-auto p-1.5">
              {debounced.length < 2 && pages.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-fg-subtle">Type at least 2 characters to search</li>}
              {debounced.length >= 2 && !results.isFetching && items.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-fg-subtle">No results for “{debounced}”</li>}
              {items.map((item, i) => (
                <li key={`${item.kind}-${item.id}`} role="option" aria-selected={i === active}>
                  <button onMouseEnter={() => setActive(i)} onClick={() => go(item.link)} className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left', i === active ? 'bg-surface-2' : '')}>
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-fg-muted">
                      <item.icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{item.title}</span>
                      <span className="block truncate text-xs text-fg-subtle">{item.subtitle}</span>
                    </span>
                    <span className="text-[10px] tracking-wide text-fg-subtle uppercase">{item.kind}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
