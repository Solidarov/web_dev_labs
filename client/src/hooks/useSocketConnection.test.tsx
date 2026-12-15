import { act, render, waitFor } from '@testing-library/react';
import toast from 'react-hot-toast';
import { useSocketConnection } from '@/hooks/useSocketConnection';
import { useAuthStore } from '@/stores/authStore';
import { usePresenceStore } from '@/stores/presenceStore';
import { admin } from '@/test/fixtures';
import { mockServer } from '@/test/mockServer';
import { connectSocket, disconnectSocket, serverEmit } from '@/test/socketMock';

vi.mock('@/services/socket', () => import('@/test/socketMock'));

function Connection() {
  useSocketConnection();
  return null;
}

const login = () =>
  act(() => useAuthStore.getState().login({ user: admin, accessToken: 'A', refreshToken: 'R1' }));

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().logout();
});

test('no socket for a guest; login connects once; logout disconnects and clears presence', () => {
  render(<Connection />);
  expect(connectSocket).not.toHaveBeenCalled();

  login();
  expect(connectSocket).toHaveBeenCalledTimes(1);
  expect(connectSocket).toHaveBeenCalledWith('A');

  act(() => usePresenceStore.getState().setOnline(['user-2']));
  act(() => useAuthStore.getState().logout());
  expect(disconnectSocket).toHaveBeenCalledTimes(1);
  expect(usePresenceStore.getState().online).toEqual([]);
});

test('auth:expired refreshes once and reconnects with the new token', async () => {
  const requests = mockServer(() => [200, { accessToken: 'B', refreshToken: 'R2' }]);
  render(<Connection />);
  login();

  act(() => serverEmit('auth:expired'));
  await waitFor(() => expect(connectSocket).toHaveBeenLastCalledWith('B'));
  expect(requests.map((request) => request.url)).toEqual(['/auth/refresh']);
  expect(connectSocket).toHaveBeenCalledTimes(2);
  expect(useAuthStore.getState().user).toEqual(admin);
});

test('a token already refreshed in another tab is used without a new refresh', async () => {
  const requests = mockServer(() => [200, { accessToken: 'C', refreshToken: 'R3' }]);
  render(<Connection />);
  login();
  localStorage.setItem(
    'auth-storage',
    JSON.stringify({ state: { user: admin, accessToken: 'B', refreshToken: 'R2' }, version: 0 }),
  );

  act(() => serverEmit('connect_error', new Error('unauthorized')));
  await waitFor(() => expect(connectSocket).toHaveBeenLastCalledWith('B'));
  expect(requests).toEqual([]);
});

test('a dead refresh token ends the session once, without reconnecting', async () => {
  const toastError = vi.spyOn(toast, 'error');
  const requests = mockServer(() => [401, { error: 'Unauthorized' }]);
  render(<Connection />);
  login();

  act(() => serverEmit('connect_error', new Error('unauthorized')));
  await waitFor(() => expect(useAuthStore.getState().user).toBeNull());
  expect(requests).toHaveLength(1);
  expect(toastError).toHaveBeenCalledTimes(1);
  expect(disconnectSocket).toHaveBeenCalledTimes(1);
  expect(connectSocket).toHaveBeenCalledTimes(1);
});

test('too many connections: no refresh, no toast, session kept', async () => {
  const toastError = vi.spyOn(toast, 'error');
  const requests = mockServer(() => [200, {}]);
  render(<Connection />);
  login();

  act(() => serverEmit('connect_error', new Error('too many connections')));
  // Long enough for a wrongly started refresh to reach the server
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(requests).toEqual([]);
  expect(toastError).not.toHaveBeenCalled();
  expect(useAuthStore.getState().accessToken).toBe('A');
});
