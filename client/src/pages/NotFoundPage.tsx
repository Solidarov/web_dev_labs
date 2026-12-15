import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <>
      <title>Сторінку не знайдено · Booking</title>
      <h1 className="text-3xl font-bold">Сторінку не знайдено</h1>
      <p className="mt-4">Такої сторінки немає або її адресу змінено.</p>
      <Link to="/" className="mt-4 inline-block text-primary-600 underline dark:text-primary-400">
        На головну
      </Link>
    </>
  );
}
