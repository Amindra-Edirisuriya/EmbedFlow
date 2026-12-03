import { api } from '@/lib/api';
import type { AuthResponse, User } from '@/types';

export const authService = {
  login: (body: { email: string; password: string }) => api.post<AuthResponse>('/auth/login', body).then((r) => r.data),
  register: (body: { name: string; email: string; password: string; includeDemoData: boolean }) => api.post<AuthResponse>('/auth/register', body).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
  updateProfile: (body: Partial<Pick<User, 'name' | 'title' | 'organization' | 'timezone'>>) => api.patch<User>('/auth/me', body).then((r) => r.data),
  changePassword: (body: { currentPassword: string; newPassword: string }) => api.patch<{ message: string }>('/auth/me/password', body).then((r) => r.data),
  updatePreferences: (body: Partial<User['preferences']>) => api.patch<User>('/auth/me/preferences', body).then((r) => r.data),
  updateIntegrations: (body: { github?: { username: string; defaultOrg: string }; jenkins?: { url: string; username: string } }) =>
    api.patch<User>('/auth/me/integrations', body).then((r) => r.data),
};
