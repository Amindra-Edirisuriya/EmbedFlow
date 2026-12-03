import { api } from '@/lib/api';
import type { IntegrationStatus, PipelineDetail, PipelineRun, PipelineWithStats } from '@/types';

export const pipelinesService = {
  integration: () => api.get<IntegrationStatus>('/pipelines/integration').then((r) => r.data),
  list: () => api.get<PipelineWithStats[]>('/pipelines').then((r) => r.data),
  get: (id: string) => api.get<PipelineDetail>(`/pipelines/${id}`).then((r) => r.data),
  trigger: (id: string) => api.post<PipelineRun>(`/pipelines/${id}/trigger`).then((r) => r.data),
  runs: (filters: { pipeline?: string; kind?: string; status?: string; limit?: number } = {}) => api.get<PipelineRun[]>('/pipelines/runs', { params: filters }).then((r) => r.data),
  run: (id: string) => api.get<PipelineRun>(`/pipelines/runs/${id}`).then((r) => r.data),
};
