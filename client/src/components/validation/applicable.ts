import type { DesignFileType, ValidationType } from '@/types';

/** Which checks make sense for a file type: ERC needs a schematic, DRC needs a PCB layout. */
export function applicableValidations(t: DesignFileType): ValidationType[] {
  return t === 'kicad_sch' ? ['erc', 'integrity'] : t === 'kicad_pcb' ? ['drc', 'integrity'] : ['integrity'];
}
