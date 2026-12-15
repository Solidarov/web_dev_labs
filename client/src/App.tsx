import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Layout from '@/components/layout/Layout';

// Each page is its own chunk, loaded when first opened; the layouts' Suspense shows Loading meanwhile
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const BookingDetailPage = lazy(() => import('@/pages/BookingDetailPage'));
const BookingFormPage = lazy(() => import('@/pages/BookingFormPage'));
const BookingsPage = lazy(() => import('@/pages/BookingsPage'));
const CategoriesPage = lazy(() => import('@/pages/CategoriesPage'));
const CategoryFormPage = lazy(() => import('@/pages/CategoryFormPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const HomePage = lazy(() => import('@/pages/HomePage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ResourceDetailPage = lazy(() => import('@/pages/ResourceDetailPage'));
const ResourceFormPage = lazy(() => import('@/pages/ResourceFormPage'));
const ResourcesPage = lazy(() => import('@/pages/ResourcesPage'));
const UserDetailPage = lazy(() => import('@/pages/UserDetailPage'));
const UserFormPage = lazy(() => import('@/pages/UserFormPage'));
const UsersPage = lazy(() => import('@/pages/UsersPage'));

export default function App() {
  return (
    // Without transitions a navigation renders together with a store change, so on logout
    // the protected page is left before it can redirect to /login and remember itself
    <BrowserRouter useTransitions={false}>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="resources" element={<ResourcesPage />} />
              <Route path="resources/:id" element={<ResourceDetailPage />} />
              <Route path="bookings" element={<BookingsPage />} />
              <Route path="bookings/new" element={<BookingFormPage />} />
              <Route path="bookings/:id" element={<BookingDetailPage />} />
              <Route path="bookings/:id/edit" element={<BookingFormPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route element={<ProtectedRoute role="admin" />}>
                <Route path="resources/new" element={<ResourceFormPage />} />
                <Route path="resources/:id/edit" element={<ResourceFormPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="categories/new" element={<CategoryFormPage />} />
                <Route path="categories/:id/edit" element={<CategoryFormPage />} />
                <Route path="users" element={<UsersPage />} />
                <Route path="users/new" element={<UserFormPage />} />
                <Route path="users/:id" element={<UserDetailPage />} />
                <Route path="users/:id/edit" element={<UserFormPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
