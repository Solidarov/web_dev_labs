import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router';
import Badge from '@/components/common/Badge';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import OnlineBadge from '@/components/common/OnlineBadge';
import QueryError from '@/components/common/QueryError';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { ROLE_LABELS } from '@/constants/app';
import { queryClient } from '@/services/queryClient';
import { deleteUser, getUser } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import { getErrorMessage } from '@/utils/errors';
import { formatDate } from '@/utils/format';

export default function UserDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const isSelf = useAuthStore((state) => state.user?.id === id);
  const [isConfirming, setIsConfirming] = useState(false);
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['users', id],
    queryFn: ({ signal }) => getUser(id, signal),
  });
  const remove = useMutation({
    mutationFn: () => deleteUser(id),
    onSuccess: () => {
      toast.success('Користувача видалено');
      queryClient.removeQueries({ queryKey: ['users', id] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const onDelete = () =>
    remove.mutate(undefined, {
      onSuccess: () => navigate('/users', { replace: true }),
      onError: (deleteError) => {
        setIsConfirming(false);
        toast.error(
          getErrorMessage(deleteError, {
            'Related record does not exist':
              'Користувач має бронювання, тому його не можна видалити.',
          }),
        );
      },
    });

  const crumbs = [
    { label: 'Панель', to: '/dashboard' },
    { label: 'Користувачі', to: '/users' },
  ];

  if (isError) {
    return (
      <>
        <Breadcrumbs items={[...crumbs, { label: 'Помилка' }]} />
        <QueryError
          error={error}
          onRetry={() => refetch()}
          back={{ to: '/users', label: 'До списку користувачів' }}
        />
      </>
    );
  }
  if (!data) return <DetailSkeleton />;

  return (
    <>
      <title>{`${data.name} · Booking`}</title>
      <Breadcrumbs items={[...crumbs, { label: data.name }]} />
      <h1 className="text-3xl font-bold wrap-anywhere">{data.name}</h1>
      <div className="mt-2">
        <Badge variant={data.role === 'admin' ? 'primary' : 'neutral'}>
          {ROLE_LABELS[data.role]}
        </Badge>
      </div>
      <dl className="mt-6 grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="font-medium">Статус</dt>
        <dd>
          <OnlineBadge userId={id} withLabel />
        </dd>
        <dt className="font-medium">Email</dt>
        <dd className="wrap-anywhere">{data.email}</dd>
        <dt className="font-medium">Створено</dt>
        <dd>{formatDate(data.createdAt)}</dd>
      </dl>
      {data.profile?.bio && (
        <p className="mt-4 whitespace-pre-line wrap-anywhere">{data.profile.bio}</p>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to={`/users/${id}/edit`} className={buttonClass({ variant: 'secondary' })}>
          Редагувати
        </Link>
        {/* An admin can't delete their own account and lock themselves out */}
        {!isSelf && (
          <Button variant="danger" onClick={() => setIsConfirming(true)}>
            Видалити
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={isConfirming}
        title="Видалити користувача?"
        message={`Користувача «${data.name}» буде видалено назавжди.`}
        onConfirm={onDelete}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
}
