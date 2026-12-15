import { Link } from 'react-router';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Card from '@/components/common/Card';
import { ROLE_LABELS } from '@/constants/app';
import { SECTIONS } from '@/constants/navigation';
import { useAuthStore } from '@/stores/authStore';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  // ProtectedRoute renders this page only with a user
  if (!user) return null;

  return (
    <>
      <Breadcrumbs items={[{ label: 'Панель' }]} />
      <h1 className="text-3xl font-bold wrap-anywhere">Вітаємо, {user.name}</h1>
      <p className="mt-4">Ваша роль: {ROLE_LABELS[user.role]}.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {SECTIONS.filter((section) => !section.adminOnly || user.role === 'admin').map(
          ({ to, label, description }) => (
            <li key={to}>
              <Link
                to={to}
                className="block h-full rounded-lg hover:shadow-md focus-visible:shadow-md"
              >
                <Card title={label} className="h-full">
                  <p className="text-gray-600 dark:text-gray-400">{description}</p>
                </Card>
              </Link>
            </li>
          ),
        )}
      </ul>
    </>
  );
}
