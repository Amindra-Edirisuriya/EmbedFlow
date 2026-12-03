import type { FirmwareBuild } from '@/types';

export function firmwareName(b: FirmwareBuild): string {
  return typeof b.firmware === 'string' ? 'Firmware' : b.firmware.name;
}
