# Звіт з лабораторної роботи 4

## Тема роботи: Реалізація React-проєкту

Здобувач освіти: Нестерук Павло Романович
Група: ІПЗ-41
GitHub репозиторій: https://github.com/Solidarov/web_dev_labs
Рівень складності: 3

## Опис проєкту

Клієнтська частина сервісу бронювання ресурсів, серверну частину якого створено в лабораторних роботах 1–3. Це односторінковий застосунок у директорії `client/`. На цьому етапі він має каркас сторінок, набір базових компонентів, темну тему та з'єднання з API: головна сторінка показує ресурси із сервера.

Технології: React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 8, Axios, ESLint 10, Prettier.

## Встановлення та запуск

Потрібні Node.js 24 LTS і npm, а також запущена серверна частина (`npm run dev` у корені репозиторію).

```bash
git clone https://github.com/Solidarov/web_dev_labs.git
cd web_dev_labs/client
npm install
cp .env.example .env
npm run dev          # http://localhost:5173
npm run build        # збірка для продакшену
```

## Структура проєкту

```
client/src/
├── components/
│   ├── common/      # базові UI-компоненти
│   └── layout/      # Header, Footer, Layout
├── constants/       # назва застосунку, посилання меню
├── hooks/           # useTheme
├── pages/           # сторінки
├── services/        # екземпляр Axios і запити до API
├── types/           # типи відповідей API
├── utils/           # форматування дат, тексти помилок
├── App.tsx          # маршрути
└── main.tsx         # точка входу
```

## Реалізований функціонал

**Рівень 1**

- Проєкт створено з шаблону Vite `react-ts`, демонстраційний вміст видалено
- Tailwind CSS 4 підключено плагіном `@tailwindcss/vite`, окремий файл конфігурації не потрібен
- ESLint (`client/eslint.config.js`, плоска конфігурація з `typescript-eslint` і правилами хуків React) замінив oxlint із шаблону. Prettier запускається командою `npm run format`, конфлікти між ними вимикає `eslint-config-prettier`
- Маршрутизація: `BrowserRouter` і вкладені маршрути в `src/App.tsx`
- Axios: спільний екземпляр у `src/services/api.ts`, запит ресурсів у `src/services/resourceService.ts`
- Структура папок відповідає методичці
- Адаптивний макет: картки ресурсів стоять в 1, 2 або 3 колонки, меню на вузькому екрані переноситься на новий рядок. На ширині 320 px горизонтального прокручування немає

**Рівень 2**

- Компоненти в `src/components/common/`: `Button` (3 варіанти, 3 розміри, стан `isLoading`), `Input`, `Card`, `Badge` (5 варіантів)
- `Header`: навігаційне меню з позначенням поточної сторінки та кнопка теми
- `Footer`: рік, електронна пошта й посилання на GitHub
- `Layout`: спільний каркас, сторінки відображаються через `Outlet`
- Сторінки: головна, «Про сервіс» і «Сторінку не знайдено» для невідомих адрес
- Власна тема в директиві `@theme` (`src/index.css`): палітра `primary` і системний шрифт
- `Loading`: індикатор завантаження з `role="status"` для екранних читачів

**Рівень 3** (виконано всі пункти)

- Змінні середовища: адреса API задається окремо для розробки (`.env.development`) і збірки (`.env.production`), назва застосунку — в `.env`. Типи змінних описано в `src/vite-env.d.ts`, тож помилка в назві не проходить перевірку типів
- Типи відповідей API в `src/types/api.types.ts`: `User`, `Category`, `Resource`, `Booking`, `PaginatedResponse<T>`, `ApiError`
- Interceptors: запит отримує заголовок `Authorization`, якщо є токен, а відповідь 401 видаляє недійсний токен
- Централізована обробка помилок: `getErrorMessage` (`src/utils/errors.ts`) перетворює будь-яку помилку на зрозумілий текст (немає з'єднання, тайм-аут, забагато запитів, збій сервера)
- `ErrorBoundary`: помилка сторінки показує повідомлення, а меню продовжує працювати
- Абсолютні імпорти `@/` через `paths` у `tsconfig.app.json` і `resolve.tsconfigPaths` у Vite. Режим `strict` увімкнено
- Форматування дат: `formatDate` і `formatDateTime` (`src/utils/format.ts`) показують час UTC із сервера в часовому поясі користувача
- Темна тема: спочатку відповідає системній, після натискання кнопки вибір зберігається в `localStorage`

Додатково створено компонент `ErrorMessage` з кнопкою повторного запиту. Головна сторінка обробляє стани завантаження, помилки й порожнього списку. Компоненти описано в `client/README.md` з прикладами використання. `Input` і форматування дат підготовлено для форм і бронювань, на сторінках вони ще не використовуються.

Особливості реалізації порівняно з методичкою:

- Типи й запити відповідають моєму API: адреса без `/api`, ідентифікатори UUID, ролі `user` / `admin`, пагінація в полі `meta`
- Відповідь 401 лише видаляє токен, бо сторінки `/login` ще немає. Для `/auth/*` токен залишається, адже там 401 може означати неправильний пароль
- Axios має тайм-аут 10 секунд і `allowAbsoluteUrls: false`, тому токен не може потрапити на інший сайт
- TypeScript зафіксовано на версії 6, бо `typescript-eslint` ще не підтримує версію 7 із шаблону Vite
- Перезавантаження в темній темі спершу показувало білу сторінку. Тепер тему задає короткий скрипт в `index.html` ще до запуску React
- `ErrorBoundary` має `key={pathname}`, інакше повідомлення про помилку залишалося б і після переходу на іншу сторінку
- `Button` за замовчуванням має `type="button"`, щоб випадково не надіслати форму
- Замість `formatPrice` додано `formatDateTime`, бо цін у сервісі немає

Перевірка: `npm run lint` і `npm run build` проходять без помилок на Node.js 24.24.0, розмір JavaScript — 324.8 кБ (106.6 кБ gzip). Сторінки перевірено в Chrome на ширині 320 і 1280 px в обох темах, зокрема порожній список, помилки 401 і 429, відсутність з'єднання та повторний запит.

## Ключові фрагменти коду

Екземпляр Axios з interceptors (`client/src/services/api.ts`):

```ts
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10_000,
  allowAbsoluteUrls: false,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && !error.config.url.startsWith('/auth/')) {
    localStorage.removeItem('accessToken');
  }
  return Promise.reject(error);
});
```

Завантаження ресурсів (`client/src/pages/HomePage.tsx`): перехід на іншу сторінку скасовує запит, а скасування не вважається помилкою:

```tsx
useEffect(() => {
  const controller = new AbortController();
  getResources({ limit: 6 }, controller.signal)
    .then(({ data }) => setResources(data))
    .catch((err) => {
      if (!controller.signal.aborted) setError(getErrorMessage(err));
    });
  return () => controller.abort();
}, [attempt]);
```

Тексти помилок для користувача (`client/src/utils/errors.ts`):

```ts
export function getErrorMessage(error: unknown) {
  if (!axios.isAxiosError<ApiError>(error)) return DEFAULT_MESSAGE;
  if (error.code === 'ECONNABORTED') return 'Сервер не відповів вчасно. Спробуйте ще раз.';
  if (!error.response) return 'Немає з’єднання із сервером. Перевірте інтернет і спробуйте ще раз.';

  const { status, data } = error.response;
  if (status === 429) return 'Забагато запитів. Зачекайте кілька хвилин і спробуйте ще раз.';
  if (status >= 500) return 'Помилка на сервері. Спробуйте пізніше.';
  return knownErrors[data?.error] ?? DEFAULT_MESSAGE;
}
```

Спільний каркас сторінок (`client/src/components/layout/Layout.tsx`):

```tsx
<Header />
<main className="container mx-auto grow px-4 py-8">
  <ErrorBoundary key={pathname}>
    <Outlet />
  </ErrorBoundary>
</main>
<Footer />
```

Перемикання теми (`client/src/hooks/useTheme.ts`):

```ts
const [theme, setTheme] = useState<Theme>(getInitialTheme);

useLayoutEffect(() => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}, [theme]);

const toggleTheme = () => {
  const next = theme === 'dark' ? 'light' : 'dark';
  setTheme(next);
  localStorage.setItem('theme', next);
};
```

## Скріншоти

![Скрін 1. Головна сторінка, світла тема](./screenshots/lab4/home_light.png)
Скрін 1. Головна сторінка, світла тема

![Скрін 2. Головна сторінка, темна тема](./screenshots/lab4/home_dark.png)
Скрін 2. Головна сторінка, темна тема

![Скрін 3. Головна сторінка на телефоні](./screenshots/lab4/home_phone.png)
Скрін 3. Головна сторінка на телефоні

![Скрін 4. Повідомлення про відсутність з'єднання](./screenshots/lab4/error.png)
Скрін 4. Повідомлення про відсутність з'єднання

![Скрін 5. Сторінка для невідомої адреси](./screenshots/lab4/not_found.png)
Скрін 5. Сторінка для невідомої адреси

## Висновки

Самооцінка: 5

Обгрунтування: виконано всі завдання трьох рівнів: налаштовано React-проєкт із TypeScript, Tailwind, ESLint і Prettier, створено набір повторно використовуваних компонентів, спільний макет, маршрутизацію, власну й темну теми. Реалізовано interceptors, централізовану обробку помилок, типи відповідей API та Error Boundary, а головна сторінка працює з реальними даними сервера. Компоненти описано в README з прикладами.
