import { CircuitBoard, FileImage, FileSpreadsheet, FileText, FolderCog, Workflow } from 'lucide-react';
import type { DesignFileType } from '@/types';
import { cn } from '@/utils/cn';

const MAP: Record<DesignFileType, { icon: typeof FileText; cls: string }> = {
  kicad_sch: { icon: Workflow, cls: 'text-primary bg-primary-soft' },
  kicad_pcb: { icon: CircuitBoard, cls: 'text-success bg-success-soft' },
  kicad_pro: { icon: FolderCog, cls: 'text-violet bg-violet-soft' },
  pdf: { icon: FileText, cls: 'text-danger bg-danger-soft' },
  image: { icon: FileImage, cls: 'text-info bg-info-soft' },
  bom_csv: { icon: FileSpreadsheet, cls: 'text-warning bg-warning-soft' },
};

export function FileTypeIcon({ type, className }: { type: DesignFileType; className?: string }) {
  const { icon: Icon, cls } = MAP[type];
  return (
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', cls, className)} aria-hidden>
      <Icon className="size-4" />
    </span>
  );
}
