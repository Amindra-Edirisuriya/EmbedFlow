import { api } from '@/lib/api';
import type { Component, ComponentDetail, ComponentInput } from '@/types';

export const componentsService = {
  list: (filters: { search?: string; category?: string } = {}) => api.get<Component[]>('/components', { params: filters }).then((r) => r.data),
  categories: () => api.get<{ category: string; count: number }[]>('/components/categories').then((r) => r.data),
  get: (id: string) => api.get<ComponentDetail>(`/components/${id}`).then((r) => r.data),
  create: (body: ComponentInput) => api.post<Component>('/components', body).then((r) => r.data),
  update: (id: string, body: Partial<ComponentInput>) => api.patch<Component>(`/components/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/components/${id}`),
};
