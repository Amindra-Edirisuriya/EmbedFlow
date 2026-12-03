import type { DesignFileType } from '@/types';
import { formatBytes } from '@/utils/format';

export const ACCEPTED_EXTENSIONS = ['.kicad_sch', '.kicad_pcb', '.kicad_pro', '.pdf', '.png', '.jpg', '.jpeg', '.svg', '.webp', '.csv'];
export const MAX_UPLOAD_MB = 25;
export const EXTENSIONS_BY_TYPE: Record<DesignFileType, string[]> = {
  kicad_sch: ['.kicad_sch'],
  kicad_pcb: ['.kicad_pcb'],
  kicad_pro: ['.kicad_pro'],
  pdf: ['.pdf'],
  image: ['.png', '.jpg', '.jpeg', '.svg', '.webp'],
  bom_csv: ['.csv'],
};

export function validateDesignFile(file: File, accept: string[] = ACCEPTED_EXTENSIONS): string | null {
  const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';
  if (!accept.includes(ext)) return `Unsupported file type “${ext || 'none'}”. Allowed: ${accept.join(', ')}`;
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `File is ${formatBytes(file.size)}; the limit is ${MAX_UPLOAD_MB} MB`;
  if (file.size === 0) return 'File is empty';
  return null;
}
