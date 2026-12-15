import axios from 'axios';
import type { ApiError } from '@/types/api.types';

const DEFAULT_MESSAGE = 'Щось пішло не так. Спробуйте ще раз.';

// The API's `error` texts that make sense to the user; the rest get the default message
const knownErrors: Record<string, string> = {
  Unauthorized: 'Увійдіть, щоб продовжити.',
  Forbidden: 'У вас немає прав на цю дію.',
  'Not found': 'Запис не знайдено.',
  'Invalid id': 'Запис не знайдено.',
  'Invalid credentials': 'Невірний email або пароль.',
  'Already exists': 'Такий запис уже існує.',
  'Related record does not exist': 'Пов’язаний запис не існує або ще використовується.',
  'Invalid query': 'Невірні параметри пошуку або сортування.',
  'Unsupported file type': 'Підтримуються JPEG, PNG, WebP і PDF.',
  'No files uploaded': 'Файл не вибрано.',
};

// `overrides` gives a page its own text for an API error, e.g. "has bookings" on delete
export function getErrorMessage(error: unknown, overrides: Record<string, string> = {}) {
  if (!axios.isAxiosError<ApiError>(error)) return DEFAULT_MESSAGE;
  if (error.code === 'ECONNABORTED') return 'Сервер не відповів вчасно. Спробуйте ще раз.';
  if (!error.response) return 'Немає з’єднання із сервером. Перевірте інтернет і спробуйте ще раз.';

  const { status, data } = error.response;
  if (status === 429) return 'Забагато запитів. Зачекайте кілька хвилин і спробуйте ще раз.';
  // The API and a proxy in front of it both answer 413 to an oversized upload
  if (status === 413) return 'Файл більший за 5 МБ.';
  if (status >= 500) return 'Помилка на сервері. Спробуйте пізніше.';
  return overrides[data?.error] ?? knownErrors[data?.error] ?? DEFAULT_MESSAGE;
}
