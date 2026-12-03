import { api } from '@/lib/api';
import type { AppNotification } from '@/types';

export const notificationsService = {
  list: (filters: { type?: string; read?: 'true' | 'false' } = {}) => api.get<{ items: AppNotification[]; unread: number }>('/notifications', { params: filters }).then((r) => r.data),
  unreadCount: () => api.get<{ unread: number }>('/notifications/unread-count').then((r) => r.data.unread),
  setRead: (id: string, read: boolean) => api.patch<AppNotification>(`/notifications/${id}`, { read }).then((r) => r.data),
  readAll: () => api.patch<{ updated: number }>('/notifications/read-all').then((r) => r.data),
  remove: (id: string) => api.delete(`/notifications/${id}`),
};
