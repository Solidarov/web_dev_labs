import { lazy, Suspense } from 'react';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import Skeleton from '@/components/common/Skeleton';
import SortableSections from '@/components/dashboard/SortableSections';
import { ROLE_LABELS } from '@/constants/app';
import { SECTIONS } from '@/constants/navigation';
import { useAuthStore } from '@/stores/authStore';

// Recharts is large: its own chunk, loaded after the page is already on screen
const BookingStats = lazy(() => import('@/components/dashboard/BookingStats'));

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  // ProtectedRoute renders this page only with a user
  if (!user) return null;

  return (
    <>
      <title>Панель · Booking</title>
      <Breadcrumbs items={[{ label: 'Панель' }]} />
      <h1 className="text-3xl font-bold wrap-anywhere">Вітаємо, {user.name}</h1>
      <p className="mt-4">Ваша роль: {ROLE_LABELS[user.role]}.</p>
      <SortableSections
        sections={SECTIONS.filter((section) => !section.adminOnly || user.role === 'admin')}
      />
      <section aria-labelledby="stats-title" className="mt-10">
        <h2 id="stats-title" className="text-2xl font-semibold">
          Статистика за останніми 100 бронюваннями
        </h2>
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-72" />}>
            <BookingStats />
          </Suspense>
        </div>
      </section>
    </>
  );
}
