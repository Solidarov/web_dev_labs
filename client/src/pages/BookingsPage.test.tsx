import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import BookingsPage from '@/pages/BookingsPage';
import { queryClient } from '@/services/queryClient';
import { mockServer } from '@/test/mockServer';
import { dayToIso } from '@/utils/format';

const resourceId = '7f6d1c3e-0000-4000-8000-000000000150';

function Search() {
  return <output aria-label="URL">{useLocation().search}</output>;
}

// One booking whose resource name tells which dates the server got
function booking(name: string) {
  return {
    id: name,
    resource: { id: resourceId, name },
    user: { id: 'user-1', name: 'Користувач' },
    startTime: '2030-01-10T09:00:00.000Z',
    endTime: '2030-01-10T10:00:00.000Z',
  };
}

function renderAt(path: string) {
  const requests = mockServer((config) => {
    if (config.url === `/resources/${resourceId}`) {
      return [200, { id: resourceId, name: 'Зал 150', description: null, categories: [] }];
    }
    const { from, to, page } = config.params;
    const name = from ? `З ${from} до ${to}` : 'Без дат';
    return [200, { data: [booking(name)], meta: { page, limit: 10, total: 11, totalPages: 2 } }];
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <BookingsPage />
        <Search />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return requests;
}

beforeEach(() => {
  queryClient.clear();
  // Only the clock: the calendar opens on December 2026
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T12:00'));
});
afterEach(() => vi.useRealTimers());

test('one picked day filters by that whole day from page 1; "Скинути" removes both', async () => {
  const user = userEvent.setup();
  const requests = renderAt('/bookings?page=2');
  await screen.findByText('Без дат');

  await user.click(screen.getByRole('button', { name: 'Період Усі дати' }));
  // Weeks start on Monday: 7 December 2026 is one
  expect(within(screen.getByRole('grid')).getAllByRole('row')[1]).toHaveAccessibleName(
    '7 8 9 10 11 12 13',
  );
  await user.click(screen.getByRole('button', { name: /15-е грудня 2026/ }));

  expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(
    '?from=2026-12-15&to=2026-12-15',
  );
  const day = `З ${dayToIso('2026-12-15')} до ${dayToIso('2026-12-15', true)}`;
  expect(await screen.findByText(day)).toBeInTheDocument();
  expect(requests.at(-1)!.params.page).toBe(1);
  expect(screen.getByRole('button', { name: /^Період 15 груд/ })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Скинути' }));

  expect(screen.getByRole('status', { name: 'URL' })).toBeEmptyDOMElement();
  expect(await screen.findByText('Без дат')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Період Усі дати' })).toBeInTheDocument();
});

test("a resource filter from the URL shows that resource's name", async () => {
  renderAt(`/bookings?resourceId=${resourceId}`);

  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Ресурс' })).toHaveValue('Зал 150'),
  );
});
