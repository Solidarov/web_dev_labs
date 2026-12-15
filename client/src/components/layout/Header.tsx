import { Link, NavLink, useNavigate } from 'react-router';
import Button from '@/components/common/Button';
import NotificationBell from '@/components/layout/NotificationBell';
import { APP_NAME } from '@/constants/app';
import { NAV_LINKS } from '@/constants/navigation';
import { useTheme } from '@/hooks/useTheme';
import * as authService from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `hover:text-primary-600 dark:hover:text-primary-400 ${
    isActive ? 'font-semibold text-primary-600 dark:text-primary-400' : ''
  }`;

export default function Header() {
  const { theme, toggleTheme } = useTheme();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  // Leave the protected page first, so the next login doesn't return to it
  const logout = () => {
    navigate('/');
    authService.logout();
  };

  return (
    <header className="bg-white shadow-md dark:bg-gray-900">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4">
        <Link to="/" className="text-2xl font-bold text-primary-600 dark:text-primary-400">
          {APP_NAME}
        </Link>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            {NAV_LINKS.map(({ to, label }) => (
              <NavLink key={to} to={to} end className={linkClass}>
                {label}
              </NavLink>
            ))}
            {user ? (
              <NavLink to="/dashboard" className={linkClass}>
                Панель
              </NavLink>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>
                  Увійти
                </NavLink>
                <NavLink to="/register" className={linkClass}>
                  Реєстрація
                </NavLink>
              </>
            )}
          </nav>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {theme === 'dark' ? 'Світла тема' : 'Темна тема'}
          </Button>
          {/* Account area, split off from navigation; the name is a label, not a link */}
          {user && (
            <div className="flex min-w-0 items-center gap-3 border-gray-300 md:border-l md:pl-6 dark:border-gray-700">
              <NotificationBell />
              <span
                className="flex min-w-0 items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400"
                title={user.name}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="size-4 shrink-0"
                >
                  <path d="M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 1 1 14 0H3Z" />
                </svg>
                <span className="max-w-40 truncate">{user.name}</span>
              </span>
              <Button variant="secondary" size="sm" onClick={logout}>
                Вийти
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
