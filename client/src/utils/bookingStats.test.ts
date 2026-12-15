import type { Booking } from '@/types/api.types';
import { bookingStats } from '@/utils/bookingStats';

// Mid-month noon UTC: the same month in any time zone the tests run in
const booking = (startTime: string, resource: string, id = resource): Booking => ({
  id: `${startTime}-${id}`,
  userId: 'user-1',
  resourceId: id,
  startTime,
  endTime: startTime,
  attachments: null,
  resource: { id, name: resource },
  user: { id: 'user-1', name: 'Користувач' },
});

test('counts per month in order, with empty months between as 0', () => {
  const { months } = bookingStats([
    booking('2026-03-15T12:00:00Z', 'A'),
    booking('2025-12-15T12:00:00Z', 'A'),
    booking('2026-03-16T12:00:00Z', 'B'),
    booking('2026-01-15T12:00:00Z', 'A'),
  ]);
  expect(months.map((month) => month.count)).toEqual([1, 1, 0, 2]);
  expect(months[0].month).toMatch(/2025/);
  expect(months[3].month).toMatch(/2026/);
});

test('keeps the 5 most booked resources, most first, ties by name, same names apart', () => {
  const bookings = [
    ...['Е', 'Д', 'Г', 'В', 'Б', 'А'].map((name) => booking('2026-03-15T12:00:00Z', name)),
    booking('2026-03-15T12:00:00Z', 'Г'),
    booking('2026-03-15T12:00:00Z', 'Г'),
    booking('2026-03-15T12:00:00Z', 'Д'),
    // Another resource with the same name is counted on its own
    booking('2026-03-15T12:00:00Z', 'Д', 'other'),
  ];
  expect(bookingStats(bookings).resources).toEqual([
    { name: 'Г', count: 3 },
    { name: 'Д', count: 2 },
    { name: 'А', count: 1 },
    { name: 'Б', count: 1 },
    { name: 'В', count: 1 },
  ]);
});
