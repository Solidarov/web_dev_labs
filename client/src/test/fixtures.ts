import type { User } from '@/types/api.types';

export const admin: User = {
  id: 'admin-1',
  name: 'Адмін',
  email: 'admin@example.com',
  role: 'admin',
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const regularUser: User = { ...admin, id: 'user-1', name: 'Користувач', role: 'user' };
