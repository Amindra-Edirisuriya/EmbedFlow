import { api } from '@/lib/api';
import type { DashboardData, SearchResult } from '@/types';

export const dashboardService = {
  get: (days = 14) => api.get<DashboardData>('/dashboard', { params: { days } }).then((r) => r.data),
  search: (q: string) => api.get<{ results: SearchResult[] }>('/search', { params: { q } }).then((r) => r.data.results),
};
