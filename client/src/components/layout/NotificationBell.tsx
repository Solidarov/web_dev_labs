import { useQuery } from '@tanstack/react-query';
import { NavLink } from 'react-router';
import { getUnreadCount } from '@/services/notificationService';

// Link to the notifications page with the unread count; live events make the count stale
export default function NotificationBell() {
  const { data: count } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: ({ signal }) => getUnreadCount(signal),
  });

  return (
    <NavLink
      to="/notifications"
      aria-label={count === undefined ? 'Сповіщення' : `Сповіщення: непрочитаних ${count}`}
      className={({ isActive }) =>
        `relative rounded p-1 hover:text-primary-600 dark:hover:text-primary-400 ${
          isActive ? 'text-primary-600 dark:text-primary-400' : 'text-gray-600 dark:text-gray-400'
        }`
      }
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="size-6">
        <path d="M10 2a6 6 0 0 0-6 6v3.6l-1.7 2.9A1 1 0 0 0 3.2 16h13.6a1 1 0 0 0 .9-1.5L16 11.6V8a6 6 0 0 0-6-6Zm0 18a3 3 0 0 1-2.8-2h5.6a3 3 0 0 1-2.8 2Z" />
      </svg>
      {!!count && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-2 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs leading-5 font-semibold text-white"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </NavLink>
  );
}
