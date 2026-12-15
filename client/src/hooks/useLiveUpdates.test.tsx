import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import OnlineBadge from '@/components/common/OnlineBadge';
import { useLiveUpdates } from '@/hooks/useLiveUpdates';
import { queryClient } from '@/services/queryClient';
import { usePresenceStore } from '@/stores/presenceStore';
import { listenerCount, serverEmit, socket } from '@/test/socketMock';

vi.mock('@/services/socket', () => import('@/test/socketMock'));

const keys = ['resources', 'categories', 'bookings', 'users', 'notifications'];

function LiveUsers() {
  useLiveUpdates();
  return <OnlineBadge userId="user-2" />;
}

// Every list is cached and fresh; returns the ones an event made stale
function invalidatedAfter(event: string) {
  keys.forEach((key) => queryClient.setQueryData([key, { page: 1 }], { data: [] }));
  act(() => serverEmit(event, { seq: 1, data: { id: 'x' } }));
  return keys.filter((key) => queryClient.getQueryState([key, { page: 1 }])?.isInvalidated);
}

beforeEach(() => {
  queryClient.clear();
  usePresenceStore.getState().clear();
});

test.each([
  ['resource:deleted', ['resources', 'bookings']],
  ['category:created', ['resources', 'categories']],
  ['booking:updated', ['bookings']],
  ['user:created', ['bookings', 'users']],
  ['notification', ['notifications']],
])('%s makes stale exactly %j', (event, expected) => {
  render(<LiveUsers />);
  expect(invalidatedAfter(event).sort()).toEqual(expected.sort());
});

test('a reconnect refetches everything, the first connection does not', () => {
  render(<LiveUsers />);
  expect(invalidatedAfter('connect')).toEqual([]);
  expect(invalidatedAfter('connect')).toEqual(keys);
});

test('presence list and presence events switch the online dot', () => {
  socket.emit.mockImplementation((event: string, ack: (response: unknown) => void) => {
    if (event === 'presence:list') ack({ users: ['admin-1', 'user-2'] });
  });
  render(<LiveUsers />);
  expect(screen.getByText('не в мережі')).toBeInTheDocument();

  act(() => serverEmit('connect'));
  expect(screen.getByText('онлайн')).toBeInTheDocument();

  act(() => serverEmit('presence', { userId: 'user-2', online: false }));
  expect(screen.getByText('не в мережі')).toBeInTheDocument();
  act(() => serverEmit('presence', { userId: 'user-2', online: true }));
  expect(screen.getByText('онлайн')).toBeInTheDocument();
});

test('StrictMode leaves one listener per event, and unmount removes them', () => {
  const { unmount } = render(
    <StrictMode>
      <LiveUsers />
    </StrictMode>,
  );
  expect(['*', 'connect', 'presence', 'notification'].map(listenerCount)).toEqual([1, 1, 1, 1]);
  unmount();
  expect(['*', 'connect', 'presence', 'notification'].map(listenerCount)).toEqual([0, 0, 0, 0]);
});
