import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuthStore } from '@/stores/authStore';
import { admin, regularUser } from '@/test/fixtures';
import type { User } from '@/types/api.types';

function LoginPage() {
  const from = (useLocation().state as { from?: { pathname: string } } | null)?.from;
  return <p>Вхід після {from?.pathname}</p>;
}

function renderAt(path: string, user: User | null) {
  useAuthStore.setState({ user });
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<p>Панель</p>} />
          <Route path="/bookings" element={<p>Бронювання</p>} />
          <Route element={<ProtectedRoute role="admin" />}>
            <Route path="/users" element={<p>Користувачі</p>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

test('a guest goes to /login and remembers the page', () => {
  renderAt('/bookings', null);
  expect(screen.getByText('Вхід після /bookings')).toBeInTheDocument();
});

test('a regular user on an admin page goes to the dashboard', () => {
  renderAt('/users', regularUser);
  expect(screen.getByText('Панель')).toBeInTheDocument();
  expect(screen.queryByText('Користувачі')).not.toBeInTheDocument();
});

test('an admin opens the admin page', () => {
  renderAt('/users', admin);
  expect(screen.getByText('Користувачі')).toBeInTheDocument();
});
