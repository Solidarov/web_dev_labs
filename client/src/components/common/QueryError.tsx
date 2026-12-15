import axios from 'axios';
import { Link } from 'react-router';
import ErrorMessage from '@/components/common/ErrorMessage';
import { getErrorMessage } from '@/utils/errors';

interface QueryErrorProps {
  error: unknown;
  onRetry: () => void;
  back?: { to: string; label: string };
}

// A failed load: the message, a retry for network and server errors (a 4xx such as
// "not found" won't change on a retry) and an optional link back to the list
export default function QueryError({ error, onRetry, back }: QueryErrorProps) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  const canRetry = status === undefined || status >= 500 || status === 429;

  return (
    <div className="space-y-4">
      <ErrorMessage message={getErrorMessage(error)} onRetry={canRetry ? onRetry : undefined} />
      {back && (
        <Link
          to={back.to}
          className="inline-block text-primary-600 underline dark:text-primary-400"
        >
          {back.label}
        </Link>
      )}
    </div>
  );
}
