import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { Toaster } from 'react-hot-toast';
import { MemoryRouter } from 'react-router';
import NotificationBell from '@/components/layout/NotificationBell';
import { useLiveUpdates } from '@/hooks/useLiveUpdates';
import { queryClient } from '@/services/queryClient';
import { mockServer } from '@/test/mockServer';
import { serverEmit } from '@/test/socketMock';

vi.mock('@/services/socket', () => import('@/test/socketMock'));

function Live() {
  useLiveUpdates();
  return <NotificationBell />;
}

function renderBell() {
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Live />
        </MemoryRouter>
        <Toaster />
      </QueryClientProvider>
    </StrictMode>,
  );
}

// The server's unread count
const unread = (total: number) => () =>
  [200, { data: [], meta: { page: 1, limit: 1, total, totalPages: total } }] as [number, unknown];

beforeEach(() => queryClient.clear());

test('a live notification shows one translated toast and the badge grows', async () => {
  let total = 3;
  mockServer(() => unread(total)());
  renderBell();
  expect(await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 3' })).toHaveTextContent(
    '3',
  );

  total = 4;
  const notification = { id: 'n9', message: 'Booking confirmed', read: false };
  act(() => serverEmit('notification', { seq: 7, data: notification }));

  expect(await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 4' })).toHaveTextContent(
    '4',
  );
  expect(screen.getAllByText('Бронювання підтверджено')).toHaveLength(1);
});

test('over 99 unread shows "99+", the label keeps the full number', async () => {
  mockServer(unread(150));
  renderBell();
  const bell = await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 150' });
  expect(bell).toHaveTextContent('99+');
});

test('no unread: no badge', async () => {
  mockServer(unread(0));
  renderBell();
  const bell = await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 0' });
  expect(bell).toHaveTextContent('');
});
