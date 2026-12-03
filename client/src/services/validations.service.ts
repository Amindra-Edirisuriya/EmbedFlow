import { api } from '@/lib/api';
import type { ValidationRun, ValidationStats, ValidationType } from '@/types';

export const validationsService = {
  list: (filters: { project?: string; design?: string; type?: string; status?: string; limit?: number } = {}) => api.get<ValidationRun[]>('/validations', { params: filters }).then((r) => r.data),
  stats: (project?: string) => api.get<ValidationStats>('/validations/stats', { params: { project } }).then((r) => r.data),
  get: (id: string) => api.get<ValidationRun>(`/validations/${id}`).then((r) => r.data),
  run: (designId: string, type: ValidationType) => api.post<ValidationRun>('/validations', { designId, type }).then((r) => r.data),
};
