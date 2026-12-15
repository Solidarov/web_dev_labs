import { useMutation, useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router';
import Badge from '@/components/common/Badge';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import QueryError from '@/components/common/QueryError';
import Skeleton, { DetailSkeleton } from '@/components/common/Skeleton';
import { deleteResource, getResource } from '@/services/resourceService';
import { queryClient } from '@/services/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { getErrorMessage } from '@/utils/errors';

// Tiptap is large: it loads in its own chunk, only when a description is shown
const RichTextView = lazy(() => import('@/components/editor/RichTextView'));

export default function ResourceDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const isAdmin = useAuthStore((state) => state.user?.role === 'admin');
  const [isConfirming, setIsConfirming] = useState(false);
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['resources', id],
    queryFn: ({ signal }) => getResource(id, signal),
  });
  const remove = useMutation({
    mutationFn: () => deleteResource(id),
    // Here, not in mutate(): the list must refresh even if the user has left this page
    onSuccess: () => {
      toast.success('Ресурс видалено');
      // Dropped, not refetched: a refetch of the deleted resource would only get a 404
      queryClient.removeQueries({ queryKey: ['resources', id] });
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });

  const onDelete = () =>
    remove.mutate(undefined, {
      onSuccess: () => navigate('/resources', { replace: true }),
      onError: (deleteError) => {
        setIsConfirming(false);
        toast.error(
          getErrorMessage(deleteError, {
            'Related record does not exist': 'Ресурс має бронювання, тому його не можна видалити.',
          }),
        );
      },
    });

  const crumbs = [
    { label: 'Панель', to: '/dashboard' },
    { label: 'Ресурси', to: '/resources' },
  ];

  if (isError) {
    return (
      <>
        <Breadcrumbs items={[...crumbs, { label: 'Помилка' }]} />
        <QueryError
          error={error}
          onRetry={() => refetch()}
          back={{ to: '/resources', label: 'До списку ресурсів' }}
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
      {data.description && (
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-16" />}>
            <RichTextView html={data.description} />
          </Suspense>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {data.categories.length > 0 ? (
          data.categories.map((category) => <Badge key={category.id}>{category.name}</Badge>)
        ) : (
          <span className="text-gray-600 dark:text-gray-400">Без категорії</span>
        )}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to={`/bookings/new?resourceId=${id}`} className={buttonClass()}>
          Забронювати
        </Link>
        {isAdmin && (
          <>
            <Link to={`/resources/${id}/edit`} className={buttonClass({ variant: 'secondary' })}>
              Редагувати
            </Link>
            <Button variant="danger" onClick={() => setIsConfirming(true)}>
              Видалити
            </Button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={isConfirming}
        title="Видалити ресурс?"
        message={`Ресурс «${data.name}» буде видалено назавжди.`}
        onConfirm={onDelete}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
}
