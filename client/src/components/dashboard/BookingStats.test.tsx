import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import BookingStats from '@/components/dashboard/BookingStats';
import { queryClient } from '@/services/queryClient';
import { mockServer } from '@/test/mockServer';

test('asks for the latest 100 bookings and says when there are none', async () => {
  const requests = mockServer(() => [
    200,
    { data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0 } },
  ]);
  render(
    <QueryClientProvider client={queryClient}>
      <BookingStats />
    </QueryClientProvider>,
  );

  expect(await screen.findByText('Ще немає бронювань.')).toBeInTheDocument();
  expect(requests).toHaveLength(1);
  expect(requests[0].url).toBe('/bookings');
  expect(requests[0].params).toEqual({ limit: 100, sort: 'startTime', order: 'desc' });
});
