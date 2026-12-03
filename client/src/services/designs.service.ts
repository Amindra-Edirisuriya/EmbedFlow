import { api, downloadFile } from '@/lib/api';
import type { HardwareDesign, HardwareDesignDetail } from '@/types';

export interface DesignFilters {
  project?: string;
  fileType?: string;
  status?: string;
  search?: string;
}
export interface UploadInput {
  file: File;
  projectId?: string;
  name?: string;
  description?: string;
  revision?: string;
  notes?: string;
}

function toForm(input: UploadInput): FormData {
  const form = new FormData();
  form.append('file', input.file);
  for (const key of ['projectId', 'name', 'description', 'revision', 'notes'] as const) {
    const v = input[key];
    if (v) form.append(key, v);
  }
  return form;
}

export const designsService = {
  list: (filters: DesignFilters = {}) => api.get<HardwareDesign[]>('/designs', { params: filters }).then((r) => r.data),
  get: (id: string) => api.get<HardwareDesignDetail>(`/designs/${id}`).then((r) => r.data),
  upload: (input: UploadInput, onProgress?: (pct: number) => void) =>
    api
      .post<HardwareDesign>('/designs', toForm(input), { onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)) })
      .then((r) => r.data),
  uploadRevision: (id: string, input: UploadInput, onProgress?: (pct: number) => void) =>
    api
      .post<HardwareDesign>(`/designs/${id}/revisions`, toForm(input), { onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)) })
      .then((r) => r.data),
  update: (id: string, body: { name?: string; description?: string }) => api.patch<HardwareDesign>(`/designs/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/designs/${id}`),
  download: (id: string, revision: string, fileName: string) => downloadFile(`/designs/${id}/revisions/${encodeURIComponent(revision)}/download`, fileName),
};
