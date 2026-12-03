import { api, downloadFile } from '@/lib/api';
import type { Board, Firmware, FirmwareBuild, FirmwareInput } from '@/types';

export const firmwareService = {
  boards: () => api.get<Board[]>('/firmware/boards').then((r) => r.data),
  list: (project?: string) => api.get<Firmware[]>('/firmware', { params: { project } }).then((r) => r.data),
  get: (id: string) => api.get<Firmware>(`/firmware/${id}`).then((r) => r.data),
  create: (body: FirmwareInput) => api.post<Firmware>('/firmware', body).then((r) => r.data),
  update: (id: string, body: Partial<Omit<FirmwareInput, 'projectId'>>) => api.patch<Firmware>(`/firmware/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/firmware/${id}`),
  triggerBuild: (id: string, body: { version?: string; branch?: string } = {}) => api.post<FirmwareBuild>(`/firmware/${id}/builds`, body).then((r) => r.data),
  builds: (filters: { firmware?: string; project?: string; status?: string; limit?: number } = {}) => api.get<FirmwareBuild[]>('/firmware/builds', { params: filters }).then((r) => r.data),
  build: (id: string) => api.get<FirmwareBuild>(`/firmware/builds/${id}`).then((r) => r.data),
  downloadArtifact: (id: string, name: string) => downloadFile(`/firmware/builds/${id}/artifact`, `${name}.manifest.json`),
};
