import { Tab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react';
import { type InfiniteData, useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import Badge from '@/components/common/Badge';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Button from '@/components/common/Button';
import ErrorMessage from '@/components/common/ErrorMessage';
import QueryError from '@/components/common/QueryError';
import { ListSkeleton } from '@/components/common/Skeleton';
import {
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_TYPES,
  notificationText,
} from '@/constants/notifications';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import { getNotifications, markNotificationRead } from '@/services/notificationService';
import { queryClient } from '@/services/queryClient';
import type { Notification, PaginatedResponse } from '@/types/api.types';
import { getErrorMessage } from '@/utils/errors';
import { formatDateTime } from '@/utils/format';

const tabClass =
  'cursor-pointer rounded px-4 py-2 font-medium hover:bg-gray-100 data-selected:bg-primary-600 data-selected:text-white dark:hover:bg-gray-800 dark:data-selected:bg-primary-600';

// Changes the items of one cached list in place, page by page
function updateList(read: boolean | undefined, change: (items: Notification[]) => Notification[]) {
  queryClient.setQueryData<InfiniteData<PaginatedResponse<Notification>>>(
    ['notifications', 'list', { read }],
    (old) =>
      old && { ...old, pages: old.pages.map((page) => ({ ...page, data: change(page.data) })) },
  );
}

export default function NotificationsPage() {
  return (
    <>
      <title>Сповіщення · Booking</title>
      <Breadcrumbs items={[{ label: 'Панель', to: '/dashboard' }, { label: 'Сповіщення' }]} />
      <h1 className="text-3xl font-bold">Сповіщення</h1>
      <TabGroup className="mt-6">
        <TabList className="flex gap-2">
          <Tab className={tabClass}>Усі</Tab>
          <Tab className={tabClass}>Непрочитані</Tab>
        </TabList>
        {/* Only the selected panel is mounted, so only its list is loaded */}
        <TabPanels className="mt-6">
          <TabPanel>
            <NotificationList />
          </TabPanel>
          <TabPanel>
            <NotificationList read={false} />
          </TabPanel>
        </TabPanels>
      </TabGroup>
    </>
  );
}

// `read: false` lists only unread ones. 10 per page, the next one loads when the end is reached
function NotificationList({ read }: { read?: boolean }) {
  // Set in the click itself: a mutation's isPending arrives a moment later, and a double click
  // in between would send a second request
  const [isMarking, setIsMarking] = useState(false);
  const notifications = useInfiniteQuery({
    queryKey: ['notifications', 'list', { read }],
    queryFn: ({ pageParam, signal }) => getNotifications({ page: pageParam, read }, signal),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
  });
  const { data, hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError } = notifications;
  // A page with a gap lost items marked read from the unread list: the server's later items
  // moved up by as many, so page N+1 would skip them. Reloading the loaded pages closes the gap
  const loadMore = () =>
    data?.pages.some((page) => page.data.length < page.meta.limit)
      ? notifications.refetch()
      : notifications.fetchNextPage();
  // Paused while anything loads and after a failed page: the button retries it
  const sentinel = useInfiniteScroll(loadMore, hasNextPage && !isFetching && !isFetchNextPageError);
  const markRead = useMutation({
    mutationFn: markNotificationRead,
    // Refetching every loaded page would cost several requests per click under the API's rate
    // limit: the cached lists change in place and only the count is reloaded. The lists are
    // only marked stale, so they reload the next time they are opened
    onSuccess: (_, id) => {
      updateList(undefined, (items) => items.map((n) => (n.id === id ? { ...n, read: true } : n)));
      updateList(false, (items) => items.filter((n) => n.id !== id));
      queryClient.invalidateQueries({ queryKey: ['notifications', 'list'], refetchType: 'none' });
      // Returning the promise keeps the items disabled until the count is reloaded
      return queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => setIsMarking(false),
  });

  if (!data) {
    return notifications.isError ? (
      <QueryError error={notifications.error} onRetry={() => notifications.refetch()} />
    ) : (
      <ListSkeleton />
    );
  }

  const items = data.pages.flatMap((page) => page.data);
  if (items.length === 0) return <p className="py-8 text-center">Сповіщень немає.</p>;

  return (
    <section aria-busy={isFetching}>
      <ul className="divide-y divide-gray-300 rounded-lg border border-gray-300 dark:divide-gray-700 dark:border-gray-700">
        {items.map((notification) => (
          <li key={notification.id}>
            {notification.read ? (
              <div className="p-4">
                <NotificationContent notification={notification} />
              </div>
            ) : (
              <button
                type="button"
                title="Позначити прочитаним"
                disabled={isMarking}
                onClick={() => {
                  setIsMarking(true);
                  markRead.mutate(notification.id);
                }}
                className="block w-full cursor-pointer bg-primary-50 p-4 text-left hover:bg-primary-100/50 disabled:cursor-wait dark:bg-gray-800 dark:hover:bg-gray-700"
              >
                <NotificationContent notification={notification} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div ref={sentinel} />
      <div className="mt-6 text-center">
        {isFetchNextPageError && <ErrorMessage message={getErrorMessage(notifications.error)} />}
        {hasNextPage ? (
          // For keyboards and when the observer can't see the end
          <Button
            variant="secondary"
            className="mt-3"
            isLoading={isFetchingNextPage}
            disabled={isFetching}
            onClick={loadMore}
          >
            Завантажити ще
          </Button>
        ) : (
          <p className="text-gray-600 dark:text-gray-400">Це всі сповіщення.</p>
        )}
      </div>
    </section>
  );
}

function NotificationContent({ notification }: { notification: Notification }) {
  const priority = NOTIFICATION_PRIORITIES[notification.priority];

  return (
    <>
      <p className={`wrap-anywhere ${notification.read ? '' : 'font-semibold'}`}>
        {!notification.read && (
          <span
            aria-hidden="true"
            className="mr-2 inline-block size-2.5 rounded-full bg-primary-600"
          />
        )}
        {notificationText(notification.message)}
        {!notification.read && <span className="sr-only"> (непрочитане)</span>}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <Badge>{NOTIFICATION_TYPES[notification.type]}</Badge>
        <Badge variant={priority.variant}>{priority.label}</Badge>
        <time dateTime={notification.createdAt} className="text-gray-600 dark:text-gray-400">
          {formatDateTime(notification.createdAt)}
        </time>
      </div>
    </>
  );
}
