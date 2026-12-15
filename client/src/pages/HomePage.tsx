import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import ErrorMessage from '@/components/common/ErrorMessage';
import Loading from '@/components/common/Loading';
import { APP_NAME } from '@/constants/app';
import { getResources } from '@/services/resourceService';
import type { Resource } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';
import { htmlToText } from '@/utils/richText';

function ResourceList({ resources }: { resources: Resource[] }) {
  if (resources.length === 0) return <p>Тут поки що нічого немає.</p>;

  // Resources need login: a guest goes to /login first and comes back to the resource
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {resources.map(({ id, name, description, categories }) => (
          <li key={id}>
            <Link
              to={`/resources/${id}`}
              className="block h-full rounded-lg hover:shadow-md focus-visible:shadow-md"
            >
              <Card title={name} className="h-full">
                {description && <p className="line-clamp-3">{htmlToText(description)}</p>}
                {categories.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categories.map((category) => (
                      <Badge key={category.id}>{category.name}</Badge>
                    ))}
                  </div>
                )}
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        to="/resources"
        className="mt-6 inline-block text-primary-600 underline dark:text-primary-400"
      >
        Усі ресурси →
      </Link>
    </>
  );
}

export default function HomePage() {
  const { data, isError, isFetching, error, refetch } = useQuery({
    queryKey: ['resources', { limit: 6 }],
    queryFn: ({ signal }) => getResources({ limit: 6 }, signal),
  });

  return (
    <>
      <title>Booking — бронювання ресурсів</title>
      <h1 className="text-3xl font-bold">Вітаємо в {APP_NAME}</h1>
      <p className="mt-4">Сервіс для бронювання ресурсів на потрібний вам час.</p>
      <section className="mt-8">
        <h2 className="mb-4 text-2xl font-semibold">Ресурси</h2>
        {/* While a retry runs, Loading replaces the error */}
        {isError && !isFetching ? (
          <ErrorMessage message={getErrorMessage(error)} onRetry={() => refetch()} />
        ) : data ? (
          <ResourceList resources={data.data} />
        ) : (
          <Loading />
        )}
      </section>
    </>
  );
}
