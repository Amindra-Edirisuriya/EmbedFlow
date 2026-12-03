import { api, downloadFile } from '@/lib/api';
import type { BomItem, BomItemInput, BomResponse } from '@/types';

export const bomService = {
  get: (project: string, search?: string) => api.get<BomResponse>('/bom', { params: { project, search } }).then((r) => r.data),
  add: (body: BomItemInput) => api.post<BomItem>('/bom', body).then((r) => r.data),
  update: (id: string, body: { reference?: string; quantity?: number; unitPrice?: number; notes?: string }) => api.patch<BomItem>(`/bom/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/bom/${id}`),
  exportCsv: (project: string) => downloadFile(`/bom/export?project=${project}`, 'bom.csv'),
};
