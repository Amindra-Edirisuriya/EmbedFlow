import { api, downloadFile } from '@/lib/api';
import type { Report, ReportCategory } from '@/types';

export const reportsService = {
  list: (category?: string) => api.get<Report[]>('/reports', { params: { category } }).then((r) => r.data),
  get: (id: string) => api.get<Report>(`/reports/${id}`).then((r) => r.data),
  generate: (body: { category: ReportCategory; projectId?: string; from?: string; to?: string }) => api.post<Report>('/reports', body).then((r) => r.data),
  remove: (id: string) => api.delete(`/reports/${id}`),
  download: (id: string, format: 'csv' | 'json') => downloadFile(`/reports/${id}/export?format=${format}`, `report.${format}`),
};
