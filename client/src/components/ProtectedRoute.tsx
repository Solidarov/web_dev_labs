import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/api.types';

interface ProtectedRouteProps {
  role?: User['role'];
}

// Only hides pages: the API still checks every request
export default function ProtectedRoute({ role }: ProtectedRouteProps) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  // `from` brings the user back to this page after login
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
