import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import Loading from '@/components/common/Loading';
import Footer from '@/components/layout/Footer';
import Header from '@/components/layout/Header';

export default function Layout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <Header />
      <main className="container mx-auto grow px-4 py-8">
        {/* The key resets the error when the user goes to another page */}
        <ErrorBoundary key={pathname}>
          {/* Header and footer stay while a page's code loads */}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}
