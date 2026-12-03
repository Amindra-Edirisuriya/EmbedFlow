import { cn } from '@/utils/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7', className)} aria-hidden>
      <rect width="32" height="32" rx="7" className="fill-surface-3" />
      <rect x="9" y="9" width="14" height="14" rx="2" fill="none" stroke="var(--ef-primary)" strokeWidth="2" />
      <path d="M13 5v4M19 5v4M13 23v4M19 23v4M5 13h4M5 19h4M23 13h4M23 19h4" stroke="var(--ef-primary)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.5" fill="var(--ef-success)" />
    </svg>
  );
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight">EmbedFlow</p>
          <p className="text-[10px] text-fg-subtle">Embedded Engineering Workspace</p>
        </div>
      )}
    </div>
  );
}
