import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import Card from '@/components/common/Card';
import QueryError from '@/components/common/QueryError';
import Skeleton from '@/components/common/Skeleton';
import { getBookings } from '@/services/bookingService';
import { bookingStats } from '@/utils/bookingStats';

// The API has no statistics endpoint: the charts count the latest 100 bookings in the browser.
// That is every booking of a regular user and a sample of an admin's
const params = { limit: 100, sort: 'startTime', order: 'desc' } as const;

// Axis text and grid take the card's text colour, so both themes stay readable
const axis = { tick: { fill: 'currentColor' }, stroke: 'currentColor' };
const tooltip = { contentStyle: { color: '#111827' } };

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card title={title}>
      <div className="text-sm text-gray-600 dark:text-gray-400">{children}</div>
    </Card>
  );
}

export default function BookingStats() {
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['bookings', params],
    queryFn: ({ signal }) => getBookings(params, signal),
  });

  if (isError) return <QueryError error={error} onRetry={() => refetch()} />;
  if (!data) return <Skeleton className="h-72" />;
  if (!data.data.length)
    return <p className="text-gray-600 dark:text-gray-400">Ще немає бронювань.</p>;

  const { months, resources } = bookingStats(data.data);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Бронювання за місяцями">
        <LineChart responsive data={months} style={{ width: '100%', height: 240 }}>
          <CartesianGrid stroke="currentColor" strokeOpacity={0.2} />
          <XAxis dataKey="month" {...axis} />
          <YAxis allowDecimals={false} width={32} {...axis} />
          <Tooltip {...tooltip} />
          <Line
            dataKey="count"
            name="Бронювань"
            stroke="var(--color-primary-500)"
            strokeWidth={2}
          />
        </LineChart>
      </ChartCard>
      <ChartCard title="Топ-5 ресурсів">
        <BarChart
          responsive
          layout="vertical"
          data={resources}
          style={{ width: '100%', height: 240 }}
        >
          <CartesianGrid stroke="currentColor" strokeOpacity={0.2} />
          <XAxis type="number" allowDecimals={false} {...axis} />
          <YAxis
            type="category"
            dataKey="name"
            width={110}
            tickFormatter={(name: string) => (name.length > 14 ? `${name.slice(0, 13)}…` : name)}
            {...axis}
          />
          <Tooltip {...tooltip} cursor={{ fillOpacity: 0.1 }} />
          <Bar dataKey="count" name="Бронювань" fill="var(--color-primary-500)" />
        </BarChart>
      </ChartCard>
    </div>
  );
}
