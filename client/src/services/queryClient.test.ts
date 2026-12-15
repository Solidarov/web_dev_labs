import { queryClient } from '@/services/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { admin, regularUser } from '@/test/fixtures';

test('the cache survives a token refresh but not a change of user', () => {
  useAuthStore.getState().login({ user: admin, accessToken: 'A', refreshToken: 'R1' });
  queryClient.setQueryData(['users', { page: 1 }], { data: [admin] });

  useAuthStore.getState().setTokens({ accessToken: 'B', refreshToken: 'R2' });
  expect(queryClient.getQueryData(['users', { page: 1 }])).toBeDefined();

  useAuthStore.getState().login({ user: regularUser, accessToken: 'C', refreshToken: 'R3' });
  expect(queryClient.getQueryData(['users', { page: 1 }])).toBeUndefined();

  queryClient.setQueryData(['bookings'], { data: [] });
  useAuthStore.getState().logout();
  expect(queryClient.getQueryData(['bookings'])).toBeUndefined();
});
