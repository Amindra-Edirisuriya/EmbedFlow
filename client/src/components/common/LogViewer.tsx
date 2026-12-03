import { useEffect, useRef } from 'react';
import { Copy } from 'lucide-react';
import { cn } from '@/utils/cn';

function lineClass(line: string): string {
  if (/\berror\b|FAILED|\*\*\*|failed to|FAIL /i.test(line)) return 'text-danger';
  if (/warning|\[SIMULATED\]|\[DEMO\]/i.test(line)) return 'text-warning';
  if (/SUCCESS|passed|succeeded|Successfully/i.test(line)) return 'text-success';
  if (/^(>|Processing|Compiling|Linking|Building)/.test(line)) return 'text-info';
  return 'text-fg-muted';
}

/** Terminal-style log output with auto-scroll while streaming. */
export function LogViewer({ lines, streaming, className, emptyText = 'No log output yet.' }: { lines: string[]; streaming?: boolean; className?: string; emptyText?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (streaming && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines.length, streaming]);
  return (
    <div className={cn('relative overflow-hidden rounded-lg border border-line bg-[#05080f]', className)}>
      <button
        onClick={() => void navigator.clipboard?.writeText(lines.join('\n'))}
        className="absolute top-2 right-2 z-10 rounded border border-white/10 bg-white/5 p-1 text-slate-400 hover:text-slate-200"
        aria-label="Copy log to clipboard"
        title="Copy log"
      >
        <Copy className="size-3.5" />
      </button>
      <div ref={ref} className="ef-scroll max-h-[420px] overflow-auto py-3 pr-10 pl-3 font-mono text-[12px] leading-5" role="log" aria-live={streaming ? 'polite' : 'off'}>
        {lines.length === 0 ? (
          <p className="text-slate-500">{emptyText}</p>
        ) : (
          lines.map((l, i) => (
            <div key={i} className="flex gap-3 whitespace-pre-wrap">
              <span className="w-7 shrink-0 text-right text-slate-600 select-none">{i + 1}</span>
              <span className={cn('min-w-0 break-all', lineClass(l))}>{l}</span>
            </div>
          ))
        )}
        {streaming && <div className="mt-1 ml-10 h-3.5 w-2 animate-pulse bg-slate-400" />}
      </div>
    </div>
  );
}
