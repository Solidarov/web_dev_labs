import { Suspense } from 'react';
import { Outlet } from 'react-router';
import Loading from '@/components/common/Loading';
import Sidebar from '@/components/layout/Sidebar';

// Protected area: sidebar next to the page; each page renders its own Breadcrumbs first
export default function DashboardLayout() {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:gap-8">
      <Sidebar />
      <div className="min-w-0 grow">
        {/* The sidebar stays while a page's code loads */}
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  );
}
