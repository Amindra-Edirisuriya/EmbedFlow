import { api } from '@/lib/api';
import type { Activity, Project, ProjectDetail, ProjectInput } from '@/types';

export interface ProjectFilters {
  search?: string;
  category?: string;
  status?: string;
  sort?: 'updated' | 'name' | 'progress' | 'target' | 'created';
}

export const projectsService = {
  list: (filters: ProjectFilters = {}) => api.get<Project[]>('/projects', { params: filters }).then((r) => r.data),
  get: (id: string) => api.get<ProjectDetail>(`/projects/${id}`).then((r) => r.data),
  create: (body: ProjectInput) => api.post<Project>('/projects', body).then((r) => r.data),
  update: (id: string, body: Partial<ProjectInput>) => api.patch<Project>(`/projects/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/projects/${id}`),
  activity: (id: string) => api.get<Activity[]>(`/projects/${id}/activity`).then((r) => r.data),
};
