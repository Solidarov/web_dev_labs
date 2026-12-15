import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import Pagination from '@/components/common/Pagination';
import QueryError from '@/components/common/QueryError';
import SearchInput from '@/components/common/SearchInput';
import SelectField from '@/components/common/SelectField';
import { ListSkeleton } from '@/components/common/Skeleton';
import List from '@/components/data/List';
import { useListParams } from '@/hooks/useListParams';
import { categoryListSchema } from '@/schemas/category.schema';
import { deleteCategory, getCategories } from '@/services/categoryService';
import { queryClient } from '@/services/queryClient';
import type { Category } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';

export default function CategoriesPage() {
  const [params, setParams] = useListParams(categoryListSchema);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const categories = useQuery({
    queryKey: ['categories', params],
    queryFn: ({ signal }) => getCategories(params, signal),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (category: Category) => deleteCategory(category.id),
    // Resources show their category names, so they refresh too
    onSuccess: () => {
      toast.success('Категорію видалено');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => setToDelete(null),
  });

  return (
    <>
      <title>Категорії · Booking</title>
      <Breadcrumbs items={[{ label: 'Панель', to: '/dashboard' }, { label: 'Категорії' }]} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Категорії</h1>
        <Link to="/categories/new" className={buttonClass()}>
          Додати
        </Link>
      </div>
      <div className="mt-6 grid items-end gap-4 sm:grid-cols-2">
        <SearchInput value={params.q ?? ''} onChange={(q) => setParams({ q })} />
        <SelectField
          label="Сортування"
          value={params.order}
          onChange={(event) => setParams({ order: event.target.value })}
        >
          <option value="asc">Назва: А–Я</option>
          <option value="desc">Назва: Я–А</option>
        </SelectField>
      </div>
      <section className="mt-6" aria-busy={categories.isFetching}>
        {categories.isError ? (
          <QueryError error={categories.error} onRetry={() => categories.refetch()} />
        ) : categories.data ? (
          <>
            <List
              items={categories.data.data}
              keyOf={(category) => category.id}
              empty="Нічого не знайдено."
              renderItem={(category) => (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">{category.name}</span>
                  <div className="flex gap-2">
                    <Link
                      to={`/categories/${category.id}/edit`}
                      className={buttonClass({ variant: 'secondary', size: 'sm' })}
                    >
                      Редагувати
                    </Link>
                    <Button variant="danger" size="sm" onClick={() => setToDelete(category)}>
                      Видалити
                    </Button>
                  </div>
                </div>
              )}
            />
            <Pagination
              page={params.page}
              totalPages={categories.data.meta.totalPages}
              onChange={(page) => setParams({ page })}
            />
          </>
        ) : (
          <ListSkeleton />
        )}
      </section>
      <ConfirmDialog
        open={toDelete !== null}
        title="Видалити категорію?"
        message={`Категорію «${toDelete?.name}» буде видалено, ресурси залишаться без неї.`}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
