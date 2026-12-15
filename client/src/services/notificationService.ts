import api from '@/services/api';
import type { Notification, PaginatedResponse } from '@/types/api.types';

// Newest first: the API sorts ascending by default
export async function getNotifications(
  params: { page: number; read?: boolean },
  signal?: AbortSignal,
) {
  const response = await api.get<PaginatedResponse<Notification>>('/notifications', {
    params: { ...params, limit: 10, sort: 'createdAt', order: 'desc' },
    signal,
  });
  return response.data;
}

// One item is enough: the count is in `meta.total`
export async function getUnreadCount(signal?: AbortSignal) {
  const response = await api.get<PaginatedResponse<Notification>>('/notifications', {
    params: { read: false, limit: 1 },
    signal,
  });
  return response.data.meta.total;
}

export async function markNotificationRead(id: string) {
  await api.patch(`/notifications/${id}`, { read: true });
}
