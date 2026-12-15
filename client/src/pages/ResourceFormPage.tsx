import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ErrorMessage from '@/components/common/ErrorMessage';
import FormField from '@/components/common/FormField';
import QueryError from '@/components/common/QueryError';
import Skeleton, { DetailSkeleton } from '@/components/common/Skeleton';
import { resourceSchema, type ResourceValues } from '@/schemas/resource.schema';
import { getCategories } from '@/services/categoryService';
import { queryClient } from '@/services/queryClient';
import { createResource, getResource, updateResource } from '@/services/resourceService';
import type { Resource } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';

// Tiptap is large: it loads in its own chunk, only on this form
const RichTextEditor = lazy(() => import('@/components/editor/RichTextEditor'));

// One form for create and edit; `resource` is the loaded record when editing
function ResourceForm({ resource }: { resource?: Resource }) {
  const navigate = useNavigate();
  const descriptionId = useId();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resourceSchema),
    defaultValues: {
      name: resource?.name ?? '',
      description: resource?.description ?? '',
      categoryIds: resource?.categories.map((category) => category.id) ?? [],
    },
  });
  const categories = useQuery({
    queryKey: ['categories', { limit: 100 }],
    queryFn: ({ signal }) => getCategories({ limit: 100 }, signal),
  });
  const save = useMutation({
    mutationFn: ({ categoryIds, ...values }: ResourceValues) => {
      const ids = categoryIds.map((id) => ({ id }));
      return resource
        ? updateResource(resource.id, { ...values, categories: { set: ids } })
        : createResource({ ...values, categories: { connect: ids } });
    },
    onSuccess: () => {
      toast.success('Ресурс збережено');
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      // Bookings show the resource name
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  // mutate() callbacks don't run once the user has left the form: no redirect back, no error
  const onSubmit = (values: ResourceValues) =>
    save.mutate(values, {
      onSuccess: (saved) => navigate(`/resources/${saved.id}`),
      onError: (error) => setError('root', { message: getErrorMessage(error) }),
    });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 max-w-xl space-y-4">
      {errors.root?.message && <ErrorMessage message={errors.root.message} />}
      <FormField label="Назва" maxLength={100} error={errors.name?.message} {...register('name')} />
      <div>
        <p id={descriptionId} className="mb-1 font-medium">
          Опис
        </p>
        <Suspense fallback={<Skeleton className="h-44" />}>
          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                value={field.value}
                onChange={field.onChange}
                labelId={descriptionId}
                errorId={`${descriptionId}-error`}
              />
            )}
          />
        </Suspense>
        {errors.description && (
          <p id={`${descriptionId}-error`} className="mt-1 text-sm text-red-700 dark:text-red-400">
            {errors.description.message}
          </p>
        )}
      </div>
      <fieldset>
        <legend className="mb-1 font-medium">Категорії</legend>
        {categories.isError ? (
          <QueryError error={categories.error} onRetry={() => categories.refetch()} />
        ) : !categories.data ? (
          <Skeleton className="h-6 w-1/2" />
        ) : (
          // A Controller, because RHF turns a single registered checkbox into a boolean
          <Controller
            name="categoryIds"
            control={control}
            render={({ field }) => (
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {categories.data.data.map(({ id, name }) => (
                  <label key={id} className="flex items-center gap-2 wrap-anywhere">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={field.value.includes(id)}
                      onChange={(event) =>
                        field.onChange(
                          event.target.checked
                            ? [...field.value, id]
                            : field.value.filter((value) => value !== id),
                        )
                      }
                    />
                    {name}
                  </label>
                ))}
                {categories.data.data.length === 0 && <p>Категорій поки немає.</p>}
              </div>
            )}
          />
        )}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={save.isPending}>
          Зберегти
        </Button>
        <Link
          to={resource ? `/resources/${resource.id}` : '/resources'}
          className={buttonClass({ variant: 'secondary' })}
        >
          Скасувати
        </Link>
      </div>
    </form>
  );
}

export default function ResourceFormPage() {
  const { id } = useParams();
  // Editing waits for the record, so the form starts from saved values, not empty ones
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['resources', id],
    queryFn: ({ signal }) => getResource(id!, signal),
    enabled: id !== undefined,
  });
  const title = id ? 'Редагування ресурсу' : 'Новий ресурс';
  const crumbs = [
    { label: 'Панель', to: '/dashboard' },
    { label: 'Ресурси', to: '/resources' },
    ...(data ? [{ label: data.name, to: `/resources/${id}` }] : []),
    { label: title },
  ];

  return (
    <>
      <title>{`${title} · Booking`}</title>
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold">{title}</h1>
      {!id ? (
        <ResourceForm />
      ) : isError ? (
        <div className="mt-6">
          <QueryError
            error={error}
            onRetry={() => refetch()}
            back={{ to: '/resources', label: 'До списку ресурсів' }}
          />
        </div>
      ) : data ? (
        <ResourceForm resource={data} />
      ) : (
        <div className="mt-6">
          <DetailSkeleton />
        </div>
      )}
    </>
  );
}
