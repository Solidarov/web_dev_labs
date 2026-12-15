import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ErrorMessage from '@/components/common/ErrorMessage';
import FormField from '@/components/common/FormField';
import QueryError from '@/components/common/QueryError';
import SelectField from '@/components/common/SelectField';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { ROLE_LABELS } from '@/constants/app';
import { userSchema, type UserInput, type UserOutput } from '@/schemas/user.schema';
import { queryClient } from '@/services/queryClient';
import { createUser, getUser, updateUser } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import type { UserDetails } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';

// One form for create and edit; `user` is the loaded record when editing
function UserForm({ user }: { user?: UserDetails }) {
  const navigate = useNavigate();
  const bioId = useId();
  // An admin can't change their own role and lock themselves out of the admin pages
  const isSelf = useAuthStore((state) => state.user?.id === user?.id);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UserInput, unknown, UserOutput>({
    resolver: zodResolver(userSchema(!user)),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      role: user?.role ?? 'user',
      password: '',
      confirmPassword: '',
      bio: '',
    },
  });
  const save = useMutation({
    // The password goes only into the create request; the API never returns it
    mutationFn: ({ name, email, role, password, bio }: UserOutput) =>
      user
        ? updateUser(user.id, { name, email, role })
        : createUser({ name, email, role, password, bio }),
    // Dropped from the mutation cache as soon as the form is left, with the password in it
    gcTime: 0,
    onSuccess: () => {
      toast.success('Користувача збережено');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      // Bookings show the user name
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  // mutate() callbacks don't run once the user has left the form: no redirect back, no error
  const onSubmit = (values: UserOutput) =>
    save.mutate(values, {
      onSuccess: (saved) => navigate(`/users/${saved.id}`),
      onError: (error) => {
        if (axios.isAxiosError(error) && error.response?.status === 409) {
          setError('email', { message: 'Цей email уже зареєстровано' });
        } else {
          setError('root', { message: getErrorMessage(error) });
        }
      },
    });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 max-w-xl space-y-4">
      {errors.root?.message && <ErrorMessage message={errors.root.message} />}
      <FormField label="Ім’я" maxLength={100} error={errors.name?.message} {...register('name')} />
      <FormField label="Email" type="email" error={errors.email?.message} {...register('email')} />
      {isSelf ? (
        // Not registered: the saved role from defaultValues is sent unchanged
        <div>
          <SelectField label="Роль" defaultValue={user?.role} disabled>
            <option value="user">{ROLE_LABELS.user}</option>
            <option value="admin">{ROLE_LABELS.admin}</option>
          </SelectField>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Власну роль змінити не можна.
          </p>
        </div>
      ) : (
        <SelectField label="Роль" error={errors.role?.message} {...register('role')}>
          <option value="user">{ROLE_LABELS.user}</option>
          <option value="admin">{ROLE_LABELS.admin}</option>
        </SelectField>
      )}
      {!user && (
        <>
          <FormField
            label="Пароль"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <FormField
            label="Повторіть пароль"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <div>
            <label htmlFor={bioId} className="mb-1 block font-medium">
              Про себе (необов’язково)
            </label>
            <textarea
              id={bioId}
              rows={3}
              maxLength={1000}
              aria-invalid={errors.bio ? true : undefined}
              aria-describedby={errors.bio ? `${bioId}-error` : undefined}
              className="w-full rounded border border-gray-500 px-3 py-2 focus:outline-2 focus:outline-primary-500 dark:bg-gray-800"
              {...register('bio')}
            />
            {errors.bio && (
              <p id={`${bioId}-error`} className="mt-1 text-sm text-red-700 dark:text-red-400">
                {errors.bio.message}
              </p>
            )}
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={save.isPending}>
          Зберегти
        </Button>
        <Link
          to={user ? `/users/${user.id}` : '/users'}
          className={buttonClass({ variant: 'secondary' })}
        >
          Скасувати
        </Link>
      </div>
    </form>
  );
}

export default function UserFormPage() {
  const { id } = useParams();
  // Editing waits for the record, so the form starts from saved values, not empty ones
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['users', id],
    queryFn: ({ signal }) => getUser(id!, signal),
    enabled: id !== undefined,
  });
  const title = id ? 'Редагування користувача' : 'Новий користувач';
  const crumbs = [
    { label: 'Панель', to: '/dashboard' },
    { label: 'Користувачі', to: '/users' },
    ...(data ? [{ label: data.name, to: `/users/${id}` }] : []),
    { label: title },
  ];

  return (
    <>
      <title>{`${title} · Booking`}</title>
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold">{title}</h1>
      {!id ? (
        <UserForm />
      ) : isError ? (
        <div className="mt-6">
          <QueryError
            error={error}
            onRetry={() => refetch()}
            back={{ to: '/users', label: 'До списку користувачів' }}
          />
        </div>
      ) : data ? (
        <UserForm user={data} />
      ) : (
        <div className="mt-6">
          <DetailSkeleton />
        </div>
      )}
    </>
  );
}
