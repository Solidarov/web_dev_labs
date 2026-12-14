import { useEffect, useState } from 'react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import ErrorMessage from '@/components/common/ErrorMessage';
import Loading from '@/components/common/Loading';
import { APP_NAME } from '@/constants/app';
import { getResources } from '@/services/resourceService';
import type { Resource } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';

function ResourceList({ resources }: { resources: Resource[] }) {
  if (resources.length === 0) return <p>Тут поки що нічого немає.</p>;

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {resources.map(({ id, name, description, categories }) => (
        <li key={id}>
          <Card title={name} className="h-full">
            {description && <p>{description}</p>}
            {categories.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {categories.map((category) => (
                  <Badge key={category.id}>{category.name}</Badge>
                ))}
              </div>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}

export default function HomePage() {
  const [resources, setResources] = useState<Resource[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getResources({ limit: 6 }, controller.signal)
      .then(({ data }) => setResources(data))
      .catch((err) => {
        // A request cancelled by the cleanup below is not an error
        if (!controller.signal.aborted) setError(getErrorMessage(err));
      });
    return () => controller.abort();
  }, [attempt]);

  // Clearing the error shows Loading instead of the button; the new attempt starts the request
  const retry = () => {
    setError('');
    setAttempt(attempt + 1);
  };

  return (
    <>
      <h1 className="text-3xl font-bold">Вітаємо в {APP_NAME}</h1>
      <p className="mt-4">Сервіс для бронювання ресурсів на потрібний вам час.</p>
      <section className="mt-8">
        <h2 className="mb-4 text-2xl font-semibold">Ресурси</h2>
        {error ? (
          <ErrorMessage message={error} onRetry={retry} />
        ) : resources ? (
          <ResourceList resources={resources} />
        ) : (
          <Loading />
        )}
      </section>
    </>
  );
}
