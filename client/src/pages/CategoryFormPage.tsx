import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ErrorMessage from '@/components/common/ErrorMessage';
import FormField from '@/components/common/FormField';
import QueryError from '@/components/common/QueryError';
import { DetailSkeleton } from '@/components/common/Skeleton';
import { categorySchema, type CategoryValues } from '@/schemas/category.schema';
import { createCategory, getCategory, updateCategory } from '@/services/categoryService';
import { queryClient } from '@/services/queryClient';
import type { Category } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';

// One form for create and edit; `category` is the loaded record when editing
function CategoryForm({ category }: { category?: Category }) {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: category?.name ?? '' },
  });
  const save = useMutation({
    mutationFn: (values: CategoryValues) =>
      category ? updateCategory(category.id, values) : createCategory(values),
    // A new name shows on resource cards too
    onSuccess: () => {
      toast.success('Категорію збережено');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });

  // mutate() callbacks don't run once the user has left the form: no redirect back, no error
  const onSubmit = (values: CategoryValues) =>
    save.mutate(values, {
      onSuccess: () => navigate('/categories'),
      onError: (error) => setError('root', { message: getErrorMessage(error) }),
    });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 max-w-xl space-y-4">
      {errors.root?.message && <ErrorMessage message={errors.root.message} />}
      <FormField label="Назва" maxLength={100} error={errors.name?.message} {...register('name')} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={save.isPending}>
          Зберегти
        </Button>
        <Link to="/categories" className={buttonClass({ variant: 'secondary' })}>
          Скасувати
        </Link>
      </div>
    </form>
  );
}

export default function CategoryFormPage() {
  const { id } = useParams();
  // Editing waits for the record, so the form starts from the saved name
  const { data, isError, error, refetch } = useQuery({
    queryKey: ['categories', id],
    queryFn: ({ signal }) => getCategory(id!, signal),
    enabled: id !== undefined,
  });
  const title = id ? 'Редагування категорії' : 'Нова категорія';

  return (
    <>
      <title>{`${title} · Booking`}</title>
      <Breadcrumbs
        items={[
          { label: 'Панель', to: '/dashboard' },
          { label: 'Категорії', to: '/categories' },
          { label: title },
        ]}
      />
      <h1 className="text-3xl font-bold">{title}</h1>
      {!id ? (
        <CategoryForm />
      ) : isError ? (
        <div className="mt-6">
          <QueryError
            error={error}
            onRetry={() => refetch()}
            back={{ to: '/categories', label: 'До списку категорій' }}
          />
        </div>
      ) : data ? (
        <CategoryForm category={data} />
      ) : (
        <div className="mt-6">
          <DetailSkeleton />
        </div>
      )}
    </>
  );
}
