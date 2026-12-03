import type { ReactNode } from 'react';
import { AlertTriangle, FlaskConical, Info } from 'lucide-react';
import { cn } from '@/utils/cn';

const styles = {
  info: { cls: 'border-primary/25 bg-primary-soft text-fg', icon: <Info className="text-primary" /> },
  warning: { cls: 'border-warning/30 bg-warning-soft text-fg', icon: <AlertTriangle className="text-warning" /> },
  simulated: { cls: 'border-dashed border-warning/40 bg-warning-soft/60 text-fg', icon: <FlaskConical className="text-warning" /> },
};

export function Notice({ tone = 'info', title, children, action, className }: { tone?: keyof typeof styles; title?: string; children: ReactNode; action?: ReactNode; className?: string }) {
  const s = styles[tone];
  return (
    <div className={cn('flex items-start gap-3 rounded-lg border px-3.5 py-2.5 text-[13px]', s.cls, className)}>
      <span className="mt-0.5 shrink-0 [&_svg]:size-4">{s.icon}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        <div className="text-fg-muted">{children}</div>
      </div>
      {action}
    </div>
  );
}
