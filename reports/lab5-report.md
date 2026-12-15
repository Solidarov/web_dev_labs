# Звіт з лабораторної роботи 5

## Тема роботи: Розроблення основного інтерфейсу та функціоналу

Здобувач освіти: Нестерук Павло Романович
Група: ІПЗ-41
GitHub репозиторій: https://github.com/Solidarov/web_dev_labs
Рівень складності: 3

## Опис проєкту

Клієнтська частина сервісу бронювання ресурсів (`client/`) тепер має вхід і реєстрацію, панель керування та сторінки створення, перегляду, редагування й видалення для ресурсів, категорій, бронювань і користувачів. Звичайний користувач бачить каталог і керує своїми бронюваннями, адміністратор керує всім.

Нові технології: Zustand, TanStack Query, React Hook Form, Zod 4, React Hot Toast.

## Встановлення та запуск

```bash
npm run dev            # у корені: серверна частина на :3000
npm run db:seed        # демонстраційні дані, лише для локальної БД
cd client && npm ci && npm run dev    # http://localhost:5173
```

Тестові облікові записи після `db:seed`: `admin@example.com` (адміністратор), `user@example.com` і `user2@example.com`, пароль `password123`.

## Реалізований функціонал

**Рівень 1**

- Сторінки входу й реєстрації (`LoginPage`, `RegisterPage`) з полем `FormField`, що пов'язує підпис, поле та текст помилки
- Сесія в Zustand (`src/stores/authStore.ts`): користувач і обидва токени зберігаються через `persist` у `localStorage`
- `ProtectedRoute` (`src/components/ProtectedRoute.tsx`): гість потрапляє на `/login`, а після входу повертається на сторінку, яку відкривав. З параметром `role="admin"` маршрут доступний лише адміністратору
- Панель керування (`DashboardPage`) з картками розділів і бічним меню
- Вихід: запит `POST /auth/logout` відкликає refresh-токен, сесія та кеш запитів очищуються
- Індикатори завантаження: кнопки показують стан `isLoading` під час надсилання форми, сторінки показують скелети
- Помилки: `ErrorMessage` з кнопкою повтору та `QueryError`, що для 404 показує «Запис не знайдено» з посиланням до списку, а повтор пропонує лише для мережевих і серверних помилок

**Рівень 2**

- Списки: ресурси (`Grid`), категорії (`List`), бронювання й користувачі (`Table`)
- Створення та редагування: одна форма на сутність (`ResourceFormPage`, `CategoryFormPage`, `BookingFormPage`, `UserFormPage`). Форма редагування чекає на запис і стартує з його значень
- Видалення з підтвердженням у `ConfirmDialog` на нативному `<dialog>`. Якщо ресурс або користувач має бронювання, з'являється пояснення, чому видалити не можна
- Валідація React Hook Form + Zod (`src/schemas/`), тексти помилок українською
- Компоненти `Grid`, `List`, `Table` (`src/components/data/`) узагальнені за типом запису. `Table` прокручується горизонтально у своїй рамці, а довгі імена переносяться
- Пагінація (`Pagination`): сторінка за межами списку, наприклад після видалення останнього запису, переходить на останню наявну

**Рівень 3** (виконано всі пункти)

- Стан: сесія в Zustand, усі дані сервера лише в TanStack Query. Ключі запитів містять параметри списку, зміни викликають `invalidateQueries`, а зміна користувача очищує кеш
- Сповіщення `react-hot-toast` після кожної зміни даних і при завершенні сесії
- Пошук із затримкою 300 мс (`SearchInput`, `useDebounce`), фільтри за категорією, ресурсом, датами та роллю
- Сортування: ресурси й категорії за назвою, бронювання за початком або кінцем, користувачі за датою, ім'ям або email, у двох напрямках
- Детальні сторінки: `/resources/:id`, `/bookings/:id` (з тривалістю), `/users/:id`
- `Breadcrumbs` на кожній сторінці панелі, останній пункт позначено `aria-current="page"`
- Скелети: `Skeleton`, `ListSkeleton`, `DetailSkeleton` і сітка карток для ресурсів
- `Sidebar`: на телефоні це висувна панель за кнопкою «Меню», що закривається посиланням, клавішею Escape або кліком поза нею. Від ширини 768 px меню видно завжди

Складна валідація Zod: перевірка між полями (`refine` для паролів і часу бронювання), `z.preprocess` для необов'язкового опису користувача, окремі вхідний і вихідний типи форми бронювання (`z.input` / `z.output`). Компоненти, їхні властивості та приклади описано в `client/README.md`.

Зміни в серверній частині:

- `PATCH /resources/:id` приймає `categories: { set: [...] }`, тож у ресурсу можна прибрати категорії
- Бронювання містять `user: { id, name }`, щоб адміністратор бачив, хто бронював. Ім'я отримують лише власник і адміністратори, а кімната `resource:<id>` у сокетах, як і раніше, бачить лише час
- `POST /users` вимагає пароль (зберігається як хеш), приймає роль лише `user` або `admin` і надсилає подію `user:created` адміністраторам
- Скрипт `scripts/seed.js` створює 3 облікові записи, 6 категорій, 30 ресурсів і 24 бронювання. Він відмовляється працювати, якщо `DATABASE_URL` не вказує на `localhost`, щоб облікові записи з відомим паролем не потрапили у віддалену БД

Особливості реалізації порівняно з методичкою:

- Відповіді API мають вигляд `{ user, accessToken, refreshToken }`, адреса API без `/api`, ідентифікатори UUID, а замість `PUT` використовується `PATCH`
- Методичка після відповіді 401 завершує сесію, тож користувача викидало б кожні 15 хвилин. Тут токен оновлюється автоматично: паралельні запити чекають одного `POST /auth/refresh`, а Web Lock не дає двом вкладкам витратити один одноразовий refresh-токен
- Після реєстрації користувач одразу входить у систему, бо API повертає токени
- Замість `confirm()` використано власний модальний діалог
- Сторінка, пошук, сортування й фільтри зберігаються в URL (`useListParams`), а не в `useState`, тому переживають перезавантаження. Неправильні значення в адресі замінюються типовими, тож API не отримує запит із помилкою 400
- Сторінки завантажуються через `lazy()`, бо з новими бібліотеками основний файл JavaScript перевищив 500 кБ. Шапка й бічне меню залишаються на екрані, поки завантажується код сторінки
- Токени зберігаються в `localStorage`, як вимагає методичка. Через це токен доступний скрипту на сторінці у разі XSS. Надійніша альтернатива — cookie з прапорцем `httpOnly`, яку JavaScript прочитати не може

Перевірка: `npm run lint` і `npm run build` проходять без помилок, основний файл JavaScript важить 372.8 кБ (122.3 кБ gzip). Тести серверної частини: 48 з 48. Кожен граничний випадок перевірено в Chrome на реальному API, на ширині 320, 375 і 1280 px, в обох темах, з часовим поясом Києва.

## Ключові фрагменти коду

Сесія користувача в Zustand (`client/src/stores/authStore.ts`):

```ts
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      login: ({ user, accessToken, refreshToken }) => set({ user, accessToken, refreshToken }),
      setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      logout: () => set({ user: null, accessToken: null, refreshToken: null }),
    }),
    { name: 'auth-storage' },
  ),
);
```

Оновлення токена після відповіді 401 (`client/src/services/api.ts`):

```ts
api.interceptors.response.use(undefined, async (error) => {
  const config: RetryConfig | undefined = error.config;
  if (error.response?.status !== 401 || !config || config.retried ||
      config.url?.startsWith('/auth/') || !useAuthStore.getState().refreshToken) {
    throw error;
  }
  config.retried = true;
  // один refresh на всі вкладки (Web Lock); інші запити лише повторюються з новим токеном
  if (!(await refreshTokens(config.headers.Authorization))) throw error;
  return api(config);
});
```

Захищений маршрут (`client/src/components/ProtectedRoute.tsx`):

```tsx
export default function ProtectedRoute({ role }: ProtectedRouteProps) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
```

Схема бронювання з перевіркою між полями (`client/src/schemas/booking.schema.ts`):

```ts
const dateTime = z
  .string()
  .min(1, { error: 'Вкажіть дату й час' })
  .transform((value) => new Date(value));

export const bookingSchema = z
  .object({ resourceId: z.uuid({ error: 'Оберіть ресурс' }), startTime: dateTime, endTime: dateTime })
  .refine((values) => values.endTime > values.startTime, {
    error: 'Кінець має бути пізніше за початок',
    path: ['endTime'],
  });

export type BookingInput = z.input<typeof bookingSchema>;   // рядки з полів форми
export type BookingOutput = z.output<typeof bookingSchema>; // об'єкти Date
```

Список ресурсів зі станом в URL (`client/src/pages/ResourcesPage.tsx`):

```tsx
const [params, setParams] = useListParams(resourceListSchema);
const query = { ...params, limit: PAGE_SIZE };
const resources = useQuery({
  queryKey: ['resources', query],
  queryFn: ({ signal }) => getResources(query, signal),
  placeholderData: keepPreviousData,
});
// ...
<SearchInput value={params.q ?? ''} onChange={(q) => setParams({ q })} />
```

## Скріншоти

![Скрін 1. Помилки валідації у формі входу](./screenshots/lab5/login-errors.png)
Скрін 1. Помилки валідації у формі входу

![Скрін 2. Сповіщення після входу](./screenshots/lab5/toast-login.png)
Скрін 2. Сповіщення після входу

![Скрін 3. Панель керування адміністратора](./screenshots/lab5/dashboard.png)
Скрін 3. Панель керування адміністратора

![Скрін 4. Бічне меню на телефоні](./screenshots/lab5/dashboard-phone-drawer.png)
Скрін 4. Бічне меню на телефоні

![Скрін 5. Пошук ресурсів](./screenshots/lab5/resources-search.png)
Скрін 5. Пошук ресурсів

![Скрін 6. Скелет під час завантаження ресурсів](./screenshots/lab5/resources-skeleton.png)
Скрін 6. Скелет під час завантаження ресурсів

![Скрін 7. Підтвердження видалення ресурсу](./screenshots/lab5/delete-dialog.png)
Скрін 7. Підтвердження видалення ресурсу

![Скрін 8. Таблиця бронювань адміністратора](./screenshots/lab5/bookings-table-admin.png)
Скрін 8. Таблиця бронювань адміністратора

![Скрін 9. Помилка часу у формі бронювання](./screenshots/lab5/booking-form-error.png)
Скрін 9. Помилка часу у формі бронювання

![Скрін 10. Таблиця користувачів](./screenshots/lab5/users-table.png)
Скрін 10. Таблиця користувачів

## Висновки

Самооцінка: 5

Обгрунтування: виконано всі 22 завдання трьох рівнів. Реалізовано аутентифікацію з автоматичним оновленням токена, захищені маршрути з перевіркою ролі, сторінки створення, перегляду, редагування й видалення для чотирьох сутностей, валідацію React Hook Form і Zod з перевірками між полями та `z.input` / `z.output`, пошук, фільтри, сортування, пагінацію, сповіщення, скелети й адаптивну бічну панель. Сесія зберігається в Zustand, дані сервера — в TanStack Query. Компоненти описано в `client/README.md` з властивостями та прикладами.
