import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useOnClickOutside } from '@/hooks/useOnClickOutside';
import { cn } from '@/utils/cn';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

export function Dropdown({ trigger, items, header, align = 'right', label }: { trigger: (props: { open: boolean; toggle: () => void }) => ReactNode; items: MenuItem[]; header?: ReactNode; align?: 'left' | 'right'; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOnClickOutside(ref, close, open);
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div role="menu" aria-label={label} className={cn('absolute top-full z-40 mt-1.5 min-w-52 animate-fade-in rounded-lg border border-line-strong bg-surface p-1 shadow-xl shadow-black/30', align === 'right' ? 'right-0' : 'left-0')}>
          {header && <div className="border-b border-line px-2.5 pt-1.5 pb-2.5 mb-1">{header}</div>}
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                close();
                item.onSelect();
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors disabled:opacity-50 [&_svg]:size-4',
                item.danger ? 'text-danger hover:bg-danger-soft' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
