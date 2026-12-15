import type { Booking } from '@/types/api.types';

// A month in the browser's time zone, as a sortable key '2026-03'
const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

// Chart data from a list of bookings: the count per month by start time, from the first month to
// the last with empty months as 0, and the 5 most booked resources (ties by name)
export function bookingStats(bookings: Booking[]) {
  const perMonth = new Map<string, number>();
  const perResource = new Map<string, { name: string; count: number }>();
  for (const { startTime, resource } of bookings) {
    const key = monthKey(new Date(startTime));
    perMonth.set(key, (perMonth.get(key) ?? 0) + 1);
    const entry = perResource.get(resource.id) ?? { name: resource.name, count: 0 };
    perResource.set(resource.id, { ...entry, count: entry.count + 1 });
  }

  const months: { month: string; count: number }[] = [];
  const keys = [...perMonth.keys()].sort();
  if (keys.length) {
    const date = new Date(`${keys[0]}-01T00:00`);
    const last = keys[keys.length - 1];
    while (monthKey(date) <= last) {
      months.push({
        month: date.toLocaleDateString('uk-UA', { month: 'short', year: 'numeric' }),
        count: perMonth.get(monthKey(date)) ?? 0,
      });
      date.setMonth(date.getMonth() + 1);
    }
  }

  const resources = [...perResource.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'uk'))
    .slice(0, 5);

  return { months, resources };
}
