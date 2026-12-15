import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router';
import Badge from '@/components/common/Badge';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import OnlineBadge from '@/components/common/OnlineBadge';
import Pagination from '@/components/common/Pagination';
import QueryError from '@/components/common/QueryError';
import SearchInput from '@/components/common/SearchInput';
import SelectField from '@/components/common/SelectField';
import { ListSkeleton } from '@/components/common/Skeleton';
import Table, { type Column } from '@/components/data/Table';
import { ROLE_LABELS } from '@/constants/app';
import { useListParams } from '@/hooks/useListParams';
import { userListSchema } from '@/schemas/user.schema';
import { queryClient } from '@/services/queryClient';
import { deleteUser, getUsers } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';
import { formatDate } from '@/utils/format';

const PAGE_SIZE = 10;

export default function UsersPage() {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [params, setParams] = useListParams(userListSchema);
  const [toDelete, setToDelete] = useState<User | null>(null);
  const query = { ...params, limit: PAGE_SIZE };
  const users = useQuery({
    queryKey: ['users', query],
    queryFn: ({ signal }) => getUsers(query, signal),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (user: User) => deleteUser(user.id),
    onSuccess: (_, user) => {
      toast.success('Користувача видалено');
      queryClient.removeQueries({ queryKey: ['users', user.id] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) =>
      toast.error(
        getErrorMessage(error, {
          'Related record does not exist':
            'Користувач має бронювання, тому його не можна видалити.',
        }),
      ),
    onSettled: () => setToDelete(null),
  });

  const columns: Column<User>[] = [
    {
      header: 'Ім’я',
      wrap: true,
      cell: (user) => (
        <span className="flex items-center gap-2">
          <OnlineBadge userId={user.id} />
          <Link
            to={`/users/${user.id}`}
            className="text-primary-600 underline dark:text-primary-400"
          >
            {user.name}
          </Link>
        </span>
      ),
    },
    { header: 'Email', wrap: true, cell: (user) => user.email },
    {
      header: 'Роль',
      cell: (user) => (
        <Badge variant={user.role === 'admin' ? 'primary' : 'neutral'}>
          {ROLE_LABELS[user.role]}
        </Badge>
      ),
    },
    { header: 'Створено', cell: (user) => formatDate(user.createdAt) },
    {
      header: 'Дії',
      cell: (user) => (
        <div className="flex gap-2">
          <Link
            to={`/users/${user.id}/edit`}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            Редагувати
          </Link>
          {/* An admin can't delete their own account and lock themselves out */}
          {user.id !== currentUserId && (
            <Button variant="danger" size="sm" onClick={() => setToDelete(user)}>
              Видалити
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <title>Користувачі · Booking</title>
      <Breadcrumbs items={[{ label: 'Панель', to: '/dashboard' }, { label: 'Користувачі' }]} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Користувачі</h1>
        <Link to="/users/new" className={buttonClass()}>
          Додати
        </Link>
      </div>
      <div className="mt-6 grid items-end gap-4 sm:grid-cols-3">
        <SearchInput value={params.q ?? ''} onChange={(q) => setParams({ q })} />
        <SelectField
          label="Роль"
          value={params.role ?? ''}
          onChange={(event) => setParams({ role: event.target.value })}
        >
          <option value="">Усі ролі</option>
          <option value="user">{ROLE_LABELS.user}</option>
          <option value="admin">{ROLE_LABELS.admin}</option>
        </SelectField>
        <SelectField
          label="Сортування"
          value={`${params.sort}:${params.order}`}
          onChange={(event) => {
            const [sort, order] = event.target.value.split(':');
            setParams({ sort, order });
          }}
        >
          <option value="createdAt:asc">Спочатку старіші</option>
          <option value="createdAt:desc">Спочатку новіші</option>
          <option value="name:asc">Ім’я: А–Я</option>
          <option value="name:desc">Ім’я: Я–А</option>
          <option value="email:asc">Email: A–Z</option>
          <option value="email:desc">Email: Z–A</option>
        </SelectField>
      </div>
      <section className="mt-6" aria-busy={users.isFetching}>
        {users.isError ? (
          <QueryError error={users.error} onRetry={() => users.refetch()} />
        ) : users.data ? (
          <>
            <Table
              columns={columns}
              items={users.data.data}
              keyOf={(user) => user.id}
              empty="Нічого не знайдено."
            />
            <Pagination
              page={params.page}
              totalPages={users.data.meta.totalPages}
              onChange={(page) => setParams({ page })}
            />
          </>
        ) : (
          <ListSkeleton />
        )}
      </section>
      <ConfirmDialog
        open={toDelete !== null}
        title="Видалити користувача?"
        message={`Користувача «${toDelete?.name}» буде видалено назавжди.`}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
