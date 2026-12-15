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
};

export function getErrorMessage(error: unknown) {
  if (!axios.isAxiosError<ApiError>(error)) return DEFAULT_MESSAGE;
  if (error.code === 'ECONNABORTED') return 'Сервер не відповів вчасно. Спробуйте ще раз.';
  if (!error.response) return 'Немає з’єднання із сервером. Перевірте інтернет і спробуйте ще раз.';

  const { status, data } = error.response;
  if (status === 429) return 'Забагато запитів. Зачекайте кілька хвилин і спробуйте ще раз.';
  if (status >= 500) return 'Помилка на сервері. Спробуйте пізніше.';
  return knownErrors[data?.error] ?? DEFAULT_MESSAGE;
}
