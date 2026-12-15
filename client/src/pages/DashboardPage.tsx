import { useAuthStore } from '@/stores/authStore';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);

  return (
    <>
      <h1 className="text-3xl font-bold wrap-anywhere">Вітаємо, {user?.name}</h1>
      <p className="mt-4">Це ваша панель керування.</p>
    </>
  );
}
