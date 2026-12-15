import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import Loading from '@/components/common/Loading';
import OfflineBanner from '@/components/common/OfflineBanner';
import Footer from '@/components/layout/Footer';
import Header from '@/components/layout/Header';
import { useLiveUpdates } from '@/hooks/useLiveUpdates';
import { useSocketConnection } from '@/hooks/useSocketConnection';

export default function Layout() {
  const { pathname } = useLocation();
  // One Socket.io connection and one set of live listeners for the whole app
  useSocketConnection();
  useLiveUpdates();

  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <Header />
      <OfflineBanner />
      <main className="container mx-auto grow px-4 py-8">
        {/* The key resets the error when the user goes to another page and restarts the
            page's entry animation, which users who prefer reduced motion don't get */}
        <ErrorBoundary key={pathname}>
          <div className="motion-safe:animate-page-in">
            {/* Header and footer stay while a page's code loads */}
            <Suspense fallback={<Loading />}>
              <Outlet />
            </Suspense>
          </div>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}
