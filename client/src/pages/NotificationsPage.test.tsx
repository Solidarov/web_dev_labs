import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InternalAxiosRequestConfig } from 'axios';
import { Toaster } from 'react-hot-toast';
import { MemoryRouter } from 'react-router';
import NotificationBell from '@/components/layout/NotificationBell';
import NotificationsPage from '@/pages/NotificationsPage';
import { queryClient } from '@/services/queryClient';
import { showSentinel } from '@/test/intersectionObserver';
import { mockServer } from '@/test/mockServer';
import { notificationsApi } from '@/test/notifications';

beforeEach(() => queryClient.clear());

function renderPage() {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <NotificationBell />
        <NotificationsPage />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
}

// Pages the list asked for (the bell asks for one item)
const listPages = (requests: InternalAxiosRequestConfig[]) =>
  requests.filter((r) => r.method === 'get' && r.params.limit === 10).map((r) => r.params.page);

// An unread item is a button named by its text
const unreadName = (n: number) => new RegExp(`^Сповіщення ${n} ?\\(непрочитане\\)`);
const unreadItem = (n: number) => screen.queryByRole('button', { name: unreadName(n) });

test('the sentinel loads page 2 once, even if it shows again while loading', async () => {
  const api = notificationsApi();
  let release = () => {};
  const requests = mockServer((config) =>
    config.params?.page === 2
      ? new Promise((resolve) => (release = () => resolve(api(config))))
      : api(config),
  );
  renderPage();
  expect(await screen.findByText('Сповіщення 10')).toBeInTheDocument();
  expect(screen.queryByText('Сповіщення 11')).not.toBeInTheDocument();

  act(() => showSentinel());
  expect(await screen.findByRole('button', { name: 'Завантаження...' })).toBeInTheDocument();
  act(() => showSentinel());
  release();

  expect(await screen.findByText('Сповіщення 11')).toBeInTheDocument();
  expect(listPages(requests)).toEqual([1, 2]);
  expect(requests.find((r) => r.params.page === 1)?.params).toMatchObject({
    sort: 'createdAt',
    order: 'desc',
  });
});

test('after the last page: end text and no more requests', async () => {
  const requests = mockServer(notificationsApi());
  renderPage();
  await screen.findByText('Сповіщення 10');

  act(() => showSentinel());
  await screen.findByText('Сповіщення 11');
  act(() => showSentinel());
  expect(await screen.findByText('Це всі сповіщення.')).toBeInTheDocument();
  expect(screen.getByText('Сповіщення 25')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Завантажити ще' })).not.toBeInTheDocument();

  act(() => showSentinel());
  expect(listPages(requests)).toEqual([1, 2, 3]);
});

test('a double click marks an item read: one PATCH, one count GET; tab and badge follow', async () => {
  const user = userEvent.setup();
  const api = notificationsApi();
  // The PATCH answers only when released, like a slow network; after it, lists never answer,
  // so what they show comes from the cache
  let release = () => {};
  let patched = false;
  const requests = mockServer((config) => {
    if (config.method === 'patch') {
      patched = true;
      return new Promise((resolve) => (release = () => resolve(api(config))));
    }
    return patched && config.params.limit === 10 ? new Promise(() => {}) : api(config);
  });
  renderPage();
  await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 17' });
  await user.click(screen.getByRole('tab', { name: 'Непрочитані' }));

  await user.dblClick(await screen.findByRole('button', { name: unreadName(1) }));
  const sent = requests.length;
  release();

  expect(await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 16' })).toBeVisible();
  expect(unreadItem(1)).not.toBeInTheDocument();
  expect(unreadItem(2)).toBeInTheDocument();
  // The PATCH (sent before the release) and only the count after it: no list is refetched
  expect(requests.filter((r) => r.method === 'patch').map((r) => [r.url, r.data])).toEqual([
    ['/notifications/n1', JSON.stringify({ read: true })],
  ]);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(requests.slice(sent).map((r) => r.params)).toEqual([{ read: false, limit: 1 }]);

  // "Усі" was loaded earlier: its cached list shows the item as read while it reloads
  await user.click(screen.getByRole('tab', { name: 'Усі' }));
  expect(screen.getByText('Сповіщення 1')).toBeInTheDocument();
  expect(unreadItem(1)).not.toBeInTheDocument();
});

test('after marking read in "Непрочитані", the next page skips no item', async () => {
  const user = userEvent.setup();
  mockServer(notificationsApi());
  renderPage();
  await user.click(screen.getByRole('tab', { name: 'Непрочитані' }));
  await user.click(await screen.findByRole('button', { name: unreadName(1) }));
  await screen.findByRole('link', { name: 'Сповіщення: непрочитаних 16' });

  // Item 11 is now on the server's page 1, so page 2 starts at item 12
  act(() => showSentinel());
  expect(await screen.findByRole('button', { name: unreadName(11) })).toBeInTheDocument();
  act(() => showSentinel());
  expect(await screen.findByText('Це всі сповіщення.')).toBeInTheDocument();
  for (let n = 2; n <= 17; n++) expect(unreadItem(n)).toBeInTheDocument();
});

test('a failed mark read shows an error and the item stays unread', async () => {
  const user = userEvent.setup();
  const api = notificationsApi();
  mockServer((config) => (config.method === 'patch' ? [500, { error: 'Boom' }] : api(config)));
  renderPage();

  await user.click(await screen.findByRole('button', { name: unreadName(2) }));

  expect(await screen.findByText('Помилка на сервері. Спробуйте пізніше.')).toBeInTheDocument();
  expect(unreadItem(2)).toBeEnabled();
  expect(screen.getByRole('link', { name: 'Сповіщення: непрочитаних 17' })).toBeVisible();
});

test('no notifications: empty text in both tabs, no badge', async () => {
  const user = userEvent.setup();
  mockServer(notificationsApi(0));
  renderPage();
  expect(await screen.findByText('Сповіщень немає.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Сповіщення: непрочитаних 0' })).toHaveTextContent('');

  await user.click(screen.getByRole('tab', { name: 'Непрочитані' }));
  expect(await screen.findByText('Сповіщень немає.')).toBeInTheDocument();
});
