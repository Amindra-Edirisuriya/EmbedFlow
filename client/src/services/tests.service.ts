import { api } from '@/lib/api';
import type { TestRun, TestStats, TestSuite, TestSuiteDetail, TestSuiteInput } from '@/types';

export const testsService = {
  stats: (project?: string) => api.get<TestStats>('/tests/stats', { params: { project } }).then((r) => r.data),
  suites: (filters: { project?: string; category?: string } = {}) => api.get<TestSuite[]>('/tests/suites', { params: filters }).then((r) => r.data),
  suite: (id: string) => api.get<TestSuiteDetail>(`/tests/suites/${id}`).then((r) => r.data),
  createSuite: (body: TestSuiteInput) => api.post<TestSuite>('/tests/suites', body).then((r) => r.data),
  removeSuite: (id: string) => api.delete(`/tests/suites/${id}`),
  runSuite: (id: string) => api.post<TestRun>(`/tests/suites/${id}/run`).then((r) => r.data),
  runs: (filters: { suite?: string; project?: string; status?: string; category?: string; limit?: number } = {}) => api.get<TestRun[]>('/tests/runs', { params: filters }).then((r) => r.data),
  run: (id: string) => api.get<TestRun>(`/tests/runs/${id}`).then((r) => r.data),
  recordManual: (runId: string, index: number, body: { status: 'passed' | 'failed' | 'skipped'; message?: string }) => api.patch<TestRun>(`/tests/runs/${runId}/cases/${index}`, body).then((r) => r.data),
};
