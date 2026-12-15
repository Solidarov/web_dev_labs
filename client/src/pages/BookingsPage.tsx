import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import FormField from '@/components/common/FormField';
import Pagination from '@/components/common/Pagination';
import QueryError from '@/components/common/QueryError';
import SelectField from '@/components/common/SelectField';
import { ListSkeleton } from '@/components/common/Skeleton';
import Table, { type Column } from '@/components/data/Table';
import { useListParams } from '@/hooks/useListParams';
import { bookingListSchema } from '@/schemas/booking.schema';
import { deleteBooking, getBookings } from '@/services/bookingService';
import { queryClient } from '@/services/queryClient';
import { getResources } from '@/services/resourceService';
import { useAuthStore } from '@/stores/authStore';
import type { Booking } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';
import { dayToIso, formatDateTime, isPast } from '@/utils/format';

const PAGE_SIZE = 10;
const linkClass = 'text-primary-600 underline dark:text-primary-400';

export default function BookingsPage() {
  const isAdmin = useAuthStore((state) => state.user?.role === 'admin');
  const [params, setParams] = useListParams(bookingListSchema);
  const [toDelete, setToDelete] = useState<Booking | null>(null);
  // The API takes moments, the filter has days: from the start of `from` to the end of `to`
  const query = {
    ...params,
    limit: PAGE_SIZE,
    from: params.from && dayToIso(params.from),
    to: params.to && dayToIso(params.to, true),
  };
  const bookings = useQuery({
    queryKey: ['bookings', query],
    queryFn: ({ signal }) => getBookings(query, signal),
    placeholderData: keepPreviousData,
  });
  // The filter's options; more than 100 resources would be cut off
  const resources = useQuery({
    queryKey: ['resources', { limit: 100, sort: 'name' }],
    queryFn: ({ signal }) => getResources({ limit: 100, sort: 'name' }, signal),
  });
  const remove = useMutation({
    mutationFn: (booking: Booking) => deleteBooking(booking.id),
    onSuccess: (_, booking) => {
      toast.success('Бронювання видалено');
      queryClient.removeQueries({ queryKey: ['bookings', booking.id] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => setToDelete(null),
  });

  const columns: Column<Booking>[] = [
    {
      header: 'Ресурс',
      wrap: true,
      cell: (booking) => (
        <Link to={`/bookings/${booking.id}`} className={linkClass}>
          {booking.resource.name}
        </Link>
      ),
    },
    // Only admins see other people's bookings
    ...(isAdmin
      ? [{ header: 'Користувач', wrap: true, cell: (booking: Booking) => booking.user.name }]
      : []),
    { header: 'Початок', cell: (booking) => formatDateTime(booking.startTime) },
    { header: 'Кінець', cell: (booking) => formatDateTime(booking.endTime) },
    {
      header: 'Дії',
      cell: (booking) => (
        <div className="flex gap-2">
          {/* A finished booking can't be changed, only deleted */}
          {!isPast(booking.endTime) && (
            <Link
              to={`/bookings/${booking.id}/edit`}
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              Редагувати
            </Link>
          )}
          <Button variant="danger" size="sm" onClick={() => setToDelete(booking)}>
            Видалити
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <Breadcrumbs items={[{ label: 'Панель', to: '/dashboard' }, { label: 'Бронювання' }]} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Бронювання</h1>
        <Link to="/bookings/new" className={buttonClass()}>
          Створити
        </Link>
      </div>
      <div className="mt-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          label="Ресурс"
          value={params.resourceId ?? ''}
          onChange={(event) => setParams({ resourceId: event.target.value })}
        >
          <option value="">Усі ресурси</option>
          {resources.data?.data.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <FormField
          label="Від"
          type="date"
          value={params.from ?? ''}
          max={params.to}
          onChange={(event) => setParams({ from: event.target.value })}
        />
        <FormField
          label="До"
          type="date"
          value={params.to ?? ''}
          min={params.from}
          onChange={(event) => setParams({ to: event.target.value })}
        />
        <SelectField
          label="Сортування"
          value={`${params.sort}:${params.order}`}
          onChange={(event) => {
            const [sort, order] = event.target.value.split(':');
            setParams({ sort, order });
          }}
        >
          <option value="startTime:asc">Початок: від ранніх</option>
          <option value="startTime:desc">Початок: від пізніх</option>
          <option value="endTime:asc">Кінець: від ранніх</option>
          <option value="endTime:desc">Кінець: від пізніх</option>
        </SelectField>
      </div>
      <section className="mt-6" aria-busy={bookings.isFetching}>
        {bookings.isError ? (
          <QueryError error={bookings.error} onRetry={() => bookings.refetch()} />
        ) : bookings.data ? (
          <>
            <Table
              columns={columns}
              items={bookings.data.data}
              keyOf={(booking) => booking.id}
              empty={
                <p>
                  Бронювань не знайдено.{' '}
                  <Link to="/bookings/new" className={linkClass}>
                    Створити
                  </Link>
                </p>
              }
            />
            <Pagination
              page={params.page}
              totalPages={bookings.data.meta.totalPages}
              onChange={(page) => setParams({ page })}
            />
          </>
        ) : (
          <ListSkeleton />
        )}
      </section>
      <ConfirmDialog
        open={toDelete !== null}
        title="Видалити бронювання?"
        message={`Бронювання ресурсу «${toDelete?.resource.name}» буде видалено.`}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
