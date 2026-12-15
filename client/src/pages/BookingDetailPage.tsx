import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router';
import Attachments from '@/components/booking/Attachments';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import QueryError from '@/components/common/QueryError';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { deleteBooking, getBooking } from '@/services/bookingService';
import { queryClient } from '@/services/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { getErrorMessage } from '@/utils/errors';
import { formatDateTime, formatDuration, isPast } from '@/utils/format';

export default function BookingDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const isAdmin = useAuthStore((state) => state.user?.role === 'admin');
  const [isConfirming, setIsConfirming] = useState(false);
  // Someone else's booking is a 404 from the API, shown as "not found"
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['bookings', id],
    queryFn: ({ signal }) => getBooking(id, signal),
  });
  const remove = useMutation({
    mutationFn: () => deleteBooking(id),
    onSuccess: () => {
      toast.success('Бронювання видалено');
      queryClient.removeQueries({ queryKey: ['bookings', id] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  const onDelete = () =>
    remove.mutate(undefined, {
      onSuccess: () => navigate('/bookings', { replace: true }),
      onError: (deleteError) => {
        setIsConfirming(false);
        toast.error(getErrorMessage(deleteError));
      },
    });

  const crumbs = [
    { label: 'Панель', to: '/dashboard' },
    { label: 'Бронювання', to: '/bookings' },
  ];

  if (isError) {
    return (
      <>
        <Breadcrumbs items={[...crumbs, { label: 'Помилка' }]} />
        <QueryError
          error={error}
          onRetry={() => refetch()}
          back={{ to: '/bookings', label: 'До списку бронювань' }}
        />
      </>
    );
  }
  if (!data) return <DetailSkeleton />;

  const rows = [
    { term: 'Початок', value: formatDateTime(data.startTime) },
    { term: 'Кінець', value: formatDateTime(data.endTime) },
    { term: 'Тривалість', value: formatDuration(data.startTime, data.endTime) },
    ...(isAdmin ? [{ term: 'Користувач', value: data.user.name }] : []),
  ];

  return (
    <>
      <title>Бронювання · Booking</title>
      <Breadcrumbs items={[...crumbs, { label: data.resource.name }]} />
      <h1 className="text-3xl font-bold wrap-anywhere">
        Бронювання:{' '}
        <Link
          to={`/resources/${data.resource.id}`}
          className="text-primary-600 underline dark:text-primary-400"
        >
          {data.resource.name}
        </Link>
      </h1>
      <dl className="mt-6 grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        {rows.map(({ term, value }) => (
          <div key={term} className="contents">
            <dt className="font-medium">{term}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap gap-3">
        {/* A finished booking can't be changed, only deleted */}
        {!isPast(data.endTime) && (
          <Link to={`/bookings/${id}/edit`} className={buttonClass({ variant: 'secondary' })}>
            Редагувати
          </Link>
        )}
        <Button variant="danger" onClick={() => setIsConfirming(true)}>
          Видалити
        </Button>
      </div>
      <Attachments bookingId={id} attachments={data.attachments ?? []} />
      <ConfirmDialog
        open={isConfirming}
        title="Видалити бронювання?"
        message={`Бронювання ресурсу «${data.resource.name}» буде видалено.`}
        onConfirm={onDelete}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
}
