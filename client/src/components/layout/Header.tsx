import { Link, NavLink } from 'react-router';
import { APP_NAME } from '@/constants/app';
import { NAV_LINKS } from '@/constants/navigation';
import { useTheme } from '@/hooks/useTheme';

export default function Header() {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="bg-white shadow-md dark:bg-gray-900">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4">
        <Link to="/" className="text-2xl font-bold text-primary-600 dark:text-primary-400">
          {APP_NAME}
        </Link>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            {NAV_LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  `hover:text-primary-600 dark:hover:text-primary-400 ${
                    isActive ? 'font-semibold text-primary-600 dark:text-primary-400' : ''
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={toggleTheme}
            className="cursor-pointer rounded border border-gray-300 px-3 py-1 text-sm hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800"
          >
            {theme === 'dark' ? 'Світла тема' : 'Темна тема'}
          </button>
        </div>
      </div>
    </header>
  );
}
