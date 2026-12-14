import { APP_NAME } from '@/constants/app';

export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Вітаємо в {APP_NAME}</h1>
      <p className="mt-4">Сервіс для бронювання ресурсів на потрібний вам час.</p>
    </>
  );
}
