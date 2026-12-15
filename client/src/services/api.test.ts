import toast from 'react-hot-toast';
import api from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import { admin } from '@/test/fixtures';
import { mockServer } from '@/test/mockServer';

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().login({ user: admin, accessToken: 'old', refreshToken: 'R1' });
});

test('two parallel 401s share one refresh and both are retried with the new token', async () => {
  const requests = mockServer((config) => {
    if (config.url === '/auth/refresh') return [200, { accessToken: 'new', refreshToken: 'R2' }];
    return config.headers.Authorization === 'Bearer new' ? [200, config.url] : [401];
  });

  const results = await Promise.all([api.get('/bookings'), api.get('/resources')]);

  expect(results.map((response) => response.data)).toEqual(['/bookings', '/resources']);
  expect(requests.filter((request) => request.url === '/auth/refresh')).toHaveLength(1);
  expect(useAuthStore.getState()).toMatchObject({ accessToken: 'new', refreshToken: 'R2' });
});

test('a rejected refresh logs out with one message', async () => {
  const toastError = vi.spyOn(toast, 'error');
  mockServer(() => [401, { error: 'Unauthorized' }]);

  await expect(api.get('/bookings')).rejects.toThrow();

  expect(useAuthStore.getState().user).toBeNull();
  expect(toastError).toHaveBeenCalledTimes(1);
  expect(toastError).toHaveBeenCalledWith('Сесія завершилась. Увійдіть знову.');
});

test('401 from /auth/login (wrong password) is not refreshed', async () => {
  const requests = mockServer(() => [401, { error: 'Invalid credentials' }]);

  await expect(api.post('/auth/login', {})).rejects.toThrow();

  expect(requests.map((request) => request.url)).toEqual(['/auth/login']);
  expect(useAuthStore.getState().refreshToken).toBe('R1');
});
