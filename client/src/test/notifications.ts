import type { InternalAxiosRequestConfig } from 'axios';
import type { Notification } from '@/types/api.types';

// The notifications API over a list kept in memory: 25 by default, the 17 newest unread
export function notificationsApi(count = 25) {
  const items: Notification[] = Array.from({ length: count }, (_, i) => ({
    id: `n${i + 1}`,
    userId: 'user-1',
    message: `Сповіщення ${i + 1}`,
    type: 'system',
    priority: 'normal',
    read: i >= 17,
    createdAt: new Date(Date.UTC(2026, 11, 15) - i * 3_600_000).toISOString(),
  }));

  // Copies, as from a real network: changing the "server" must not change cached data
  return (config: InternalAxiosRequestConfig): [number, unknown] => structuredClone(reply(config));

  function reply(config: InternalAxiosRequestConfig): [number, unknown] {
    if (config.method === 'patch') {
      const item = items.find((n) => config.url === `/notifications/${n.id}`)!;
      item.read = true;
      return [200, item];
    }
    const { page = 1, limit = 10, read } = config.params;
    const list = read === undefined ? items : items.filter((n) => n.read === read);
    const meta = { page, limit, total: list.length, totalPages: Math.ceil(list.length / limit) };
    return [200, { data: list.slice((page - 1) * limit, page * limit), meta }];
  }
}
