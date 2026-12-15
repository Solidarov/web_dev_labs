import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ErrorMessage from '@/components/common/ErrorMessage';
import FormField from '@/components/common/FormField';
import QueryError from '@/components/common/QueryError';
import SelectField from '@/components/common/SelectField';
import Skeleton, { DetailSkeleton } from '@/components/common/Skeleton';
import {
  bookingSchema,
  newBookingSchema,
  type BookingInput,
  type BookingOutput,
} from '@/schemas/booking.schema';
import { createBooking, getBooking, updateBooking } from '@/services/bookingService';
import { queryClient } from '@/services/queryClient';
import { getResources } from '@/services/resourceService';
import type { Booking } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';
import { isPast, toDateTimeInput } from '@/utils/format';

// One form for create and edit; `booking` is the loaded record when editing
function BookingForm({ booking }: { booking?: Booking }) {
  const navigate = useNavigate();
  // `/bookings/new?resourceId=…` (the resource page's "Забронювати") preselects the resource
  const [searchParams] = useSearchParams();
  // Input: the strings the fields hold; output: what the schema gives after turning them into dates
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BookingInput, unknown, BookingOutput>({
    resolver: zodResolver(booking ? bookingSchema : newBookingSchema),
    defaultValues: {
      resourceId: booking?.resourceId ?? searchParams.get('resourceId') ?? '',
      startTime: booking ? toDateTimeInput(booking.startTime) : '',
      endTime: booking ? toDateTimeInput(booking.endTime) : '',
    },
  });
  // The options; more than 100 resources would be cut off
  const resources = useQuery({
    queryKey: ['resources', { limit: 100, sort: 'name' }],
    queryFn: ({ signal }) => getResources({ limit: 100, sort: 'name' }, signal),
  });
  const save = useMutation({
    // Both times are always sent: the API doesn't check one new time against the stored other
    mutationFn: ({ resourceId, startTime, endTime }: BookingOutput) => {
      const body = {
        resourceId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      };
      return booking ? updateBooking(booking.id, body) : createBooking(body);
    },
    onSuccess: () => {
      toast.success('Бронювання збережено');
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  // mutate() callbacks don't run once the user has left the form: no redirect back, no error
  const onSubmit = (values: BookingOutput) =>
    save.mutate(values, {
      onSuccess: (saved) => navigate(`/bookings/${saved.id}`),
      onError: (error) => setError('root', { message: getErrorMessage(error) }),
    });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 max-w-xl space-y-4">
      {errors.root?.message && <ErrorMessage message={errors.root.message} />}
      {resources.isError ? (
        <QueryError error={resources.error} onRetry={() => resources.refetch()} />
      ) : !resources.data ? (
        <Skeleton className="h-16" />
      ) : (
        // Rendered with its options, so the preselected value finds its option
        <SelectField label="Ресурс" error={errors.resourceId?.message} {...register('resourceId')}>
          <option value="">Оберіть ресурс</option>
          {resources.data.data.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
      )}
      <FormField
        label="Початок"
        type="datetime-local"
        error={errors.startTime?.message}
        {...register('startTime')}
      />
      <FormField
        label="Кінець"
        type="datetime-local"
        error={errors.endTime?.message}
        {...register('endTime')}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={save.isPending}>
          Зберегти
        </Button>
        <Link
          to={booking ? `/bookings/${booking.id}` : '/bookings'}
          className={buttonClass({ variant: 'secondary' })}
        >
          Скасувати
        </Link>
      </div>
    </form>
  );
}

export default function BookingFormPage() {
  const { id } = useParams();
  // Editing waits for the record, so the form starts from the saved times
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['bookings', id],
    queryFn: ({ signal }) => getBooking(id!, signal),
    enabled: id !== undefined,
  });
  const title = id ? 'Редагування бронювання' : 'Нове бронювання';
  const crumbs = [
    { label: 'Панель', to: '/dashboard' },
    { label: 'Бронювання', to: '/bookings' },
    ...(data ? [{ label: data.resource.name, to: `/bookings/${id}` }] : []),
    { label: title },
  ];

  return (
    <>
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold">{title}</h1>
      {!id ? (
        <BookingForm />
      ) : isError ? (
        <div className="mt-6">
          <QueryError
            error={error}
            onRetry={() => refetch()}
            back={{ to: '/bookings', label: 'До списку бронювань' }}
          />
        </div>
      ) : data && isPast(data.endTime) ? (
        // Edit buttons are hidden for finished bookings; this covers a typed or old URL
        <div className="mt-6 space-y-4">
          <p>Завершене бронювання змінити не можна.</p>
          <Link
            to={`/bookings/${id}`}
            className="inline-block text-primary-600 underline dark:text-primary-400"
          >
            До бронювання
          </Link>
        </div>
      ) : data ? (
        <BookingForm booking={data} />
      ) : (
        <div className="mt-6">
          <DetailSkeleton />
        </div>
      )}
    </>
  );
}
