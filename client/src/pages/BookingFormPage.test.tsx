import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import BookingFormPage from '@/pages/BookingFormPage';
import { queryClient } from '@/services/queryClient';
import { mockServer } from '@/test/mockServer';

const resources = [
  { id: '7f6d1c3e-0000-4000-8000-000000000001', name: 'Аудиторія 101', categories: [] },
  { id: '7f6d1c3e-0000-4000-8000-000000000002', name: 'Аудиторія 102', categories: [] },
];
const booking = {
  id: 'b1',
  resourceId: '7f6d1c3e-0000-4000-8000-000000000150',
  startTime: '2030-01-10T09:00:00.000Z',
  endTime: '2030-01-10T10:00:00.000Z',
  resource: { id: '7f6d1c3e-0000-4000-8000-000000000150', name: 'Зал 150' },
  user: { id: 'user-1', name: 'Користувач' },
  attachments: [],
};

// The resource list finds by name; the booking is the one being edited
function api() {
  return mockServer((config) => {
    if (config.url === '/bookings/b1') return [200, booking];
    if (config.method === 'post') return [201, { ...booking, id: 'b2' }];
    const q: string = config.params?.q ?? '';
    const data = resources.filter((r) => r.name.includes(q));
    return [200, { data, meta: { page: 1, limit: 10, total: data.length, totalPages: 1 } }];
  });
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bookings/new" element={<BookingFormPage />} />
          <Route path="/bookings/:id/edit" element={<BookingFormPage />} />
          <Route path="/bookings/:id" element={<p>Сторінка бронювання</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => queryClient.clear());

test('typing sends one search after the pause; the picked resource clears the error and is saved', async () => {
  const requests = api();
  const user = userEvent.setup();
  renderAt('/bookings/new');
  await user.click(screen.getByRole('button', { name: 'Зберегти' }));
  await screen.findByText('Оберіть ресурс');
  const picker = screen.getByRole('combobox', { name: 'Ресурс' });
  expect(picker).toHaveAccessibleDescription('Оберіть ресурс');
  expect(picker).toHaveAttribute('aria-invalid', 'true');

  await user.click(screen.getByRole('combobox', { name: 'Ресурс' }));
  await screen.findByRole('option', { name: 'Аудиторія 101' });
  await user.keyboard('102');
  // The server's answer to the search leaves one option
  await waitFor(() => expect(screen.queryByRole('option', { name: 'Аудиторія 101' })).toBeNull());
  await user.click(await screen.findByRole('option', { name: 'Аудиторія 102' }));

  const searches = requests.filter((r) => r.url === '/resources').map((r) => r.params.q);
  expect(searches).toEqual([undefined, '102']);
  expect(screen.getByRole('combobox', { name: 'Ресурс' })).toHaveValue('Аудиторія 102');
  expect(screen.queryByText('Оберіть ресурс')).not.toBeInTheDocument();

  await user.type(screen.getByLabelText('Початок'), '2030-01-10T10:00');
  await user.type(screen.getByLabelText('Кінець'), '2030-01-10T11:00');
  await user.click(screen.getByRole('button', { name: 'Зберегти' }));

  await screen.findByText('Сторінка бронювання');
  const post = requests.find((r) => r.method === 'post')!;
  expect(JSON.parse(post.data).resourceId).toBe(resources[1].id);
});

test('editing shows the booked resource even if a search would not list it', async () => {
  const requests = api();
  renderAt('/bookings/b1/edit');

  expect(await screen.findByRole('combobox', { name: 'Ресурс' })).toHaveValue('Зал 150');
  // Its name comes from the booking: no extra request for the resource
  await waitFor(() => expect(requests.map((r) => r.url)).toEqual(['/bookings/b1']));
});
