import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import Badge from '@/components/common/Badge';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { buttonClass } from '@/components/common/buttonClass';
import Card from '@/components/common/Card';
import Pagination from '@/components/common/Pagination';
import QueryError from '@/components/common/QueryError';
import SearchInput from '@/components/common/SearchInput';
import SelectField from '@/components/common/SelectField';
import Skeleton from '@/components/common/Skeleton';
import Grid from '@/components/data/Grid';
import { useListParams } from '@/hooks/useListParams';
import { resourceListSchema } from '@/schemas/resource.schema';
import { getCategories } from '@/services/categoryService';
import { getResources } from '@/services/resourceService';
import { useAuthStore } from '@/stores/authStore';
import { htmlToText } from '@/utils/richText';

const PAGE_SIZE = 12;

export default function ResourcesPage() {
  const isAdmin = useAuthStore((state) => state.user?.role === 'admin');
  const [params, setParams] = useListParams(resourceListSchema);
  const query = { ...params, limit: PAGE_SIZE };
  // Previous page stays on screen while the next one loads, instead of a skeleton flash
  const resources = useQuery({
    queryKey: ['resources', query],
    queryFn: ({ signal }) => getResources(query, signal),
    placeholderData: keepPreviousData,
  });
  // The filter's options; more than 100 categories would be cut off
  const categories = useQuery({
    queryKey: ['categories', { limit: 100 }],
    queryFn: ({ signal }) => getCategories({ limit: 100 }, signal),
  });

  return (
    <>
      <title>Ресурси · Booking</title>
      <Breadcrumbs items={[{ label: 'Панель', to: '/dashboard' }, { label: 'Ресурси' }]} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Ресурси</h1>
        {isAdmin && (
          <Link to="/resources/new" className={buttonClass()}>
            Додати
          </Link>
        )}
      </div>
      <div className="mt-6 grid items-end gap-4 sm:grid-cols-3">
        <SearchInput value={params.q ?? ''} onChange={(q) => setParams({ q })} />
        <SelectField
          label="Категорія"
          value={params.categoryId ?? ''}
          onChange={(event) => setParams({ categoryId: event.target.value })}
        >
          <option value="">Усі категорії</option>
          {categories.data?.data.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Сортування"
          value={params.order}
          onChange={(event) => setParams({ order: event.target.value })}
        >
          <option value="asc">Назва: А–Я</option>
          <option value="desc">Назва: Я–А</option>
        </SelectField>
      </div>
      <section className="mt-6" aria-busy={resources.isFetching}>
        {resources.isError ? (
          <QueryError error={resources.error} onRetry={() => resources.refetch()} />
        ) : resources.data ? (
          <>
            <Grid
              items={resources.data.data}
              keyOf={(resource) => resource.id}
              empty="Нічого не знайдено."
              renderItem={({ id, name, description, categories }) => (
                <Link
                  to={`/resources/${id}`}
                  className="block h-full rounded-lg hover:shadow-md focus-visible:shadow-md"
                >
                  <Card title={name} className="h-full">
                    {description && (
                      <p className="line-clamp-3 text-gray-600 dark:text-gray-400">
                        {htmlToText(description)}
                      </p>
                    )}
                    {categories.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {categories.map((category) => (
                          <Badge key={category.id}>{category.name}</Badge>
                        ))}
                      </div>
                    )}
                  </Card>
                </Link>
              )}
            />
            <Pagination
              page={params.page}
              totalPages={resources.data.meta.totalPages}
              onChange={(page) => setParams({ page })}
            />
          </>
        ) : (
          <div
            role="status"
            aria-label="Завантаження"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
