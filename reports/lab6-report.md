# Звіт з лабораторної роботи 6

## Тема роботи: Реалізація розширених можливостей та розгортання клієнтської частини

Здобувач освіти: Нестерук Павло Романович
Група: ІПЗ-41
GitHub репозиторій: https://github.com/Solidarov/web_dev_labs
Рівень складності: 3

## Опис проєкту

Клієнтська частина сервісу бронювання ресурсів отримала оновлення в реальному часі через Socket.io, сторінку сповіщень, набір розширених компонентів (пошуковий список, календар, редактор тексту, обрізання зображень, графіки, перетягування карток), PWA з офлайн-режимом, SEO та CI/CD. Застосунок розгорнуто:

- клієнтська частина (Vercel): https://web-dev-labs-six.vercel.app
- серверна частина (Render, БД на Neon): https://booking-api-ye7w.onrender.com, Swagger на `/docs`

Нові технології: Socket.io-client, Headless UI, react-day-picker, Tiptap, react-easy-crop, Recharts, dnd-kit, vite-plugin-pwa, Vitest і Testing Library.

## Встановлення та запуск

```bash
npm run dev            # у корені: серверна частина на :3000
npm run db:seed        # демонстраційні дані, лише для локальної БД
cd client && npm ci && npm run dev    # http://localhost:5173
npm test               # у client/: 58 тестів Vitest
```

Тестовий обліковий запис на розгорнутій версії та повна інструкція розгортання наведені в кореневому `README.md`.

## Реалізований функціонал

**Рівень 1**

- Socket.io-client: одне з'єднання на застосунок (`src/services/socket.ts`), токен передається в `auth`, а не в адресі. `useSocketConnection` підключає сокет після входу, відключає після виходу та оновлює прострочений токен
- Сповіщення в реальному часі: подія `notification` показує toast, а дзвіночок у шапці (`NotificationBell`) оновлює лічильник непрочитаних
- Онлайн-статус: сховище `presenceStore` наповнюється через `presence:list` і події `presence`, `OnlineBadge` показує зелену точку в таблиці та на сторінці користувача
- Оновлення списків: `useLiveUpdates` перетворює події `resource:*`, `category:*`, `booking:*`, `user:*`, `notification` на `invalidateQueries` для відповідних ключів
- Модальні вікна: `Modal` на Headless UI `Dialog` (пастка фокусу, Escape, анімація), на ньому побудовано `ConfirmDialog` для всіх видалень і діалог обрізання
- Таби «Усі» / «Непрочитані» на сторінці `/notifications` (Headless UI `TabGroup`)
- Випадний список із пошуком `ResourcePicker` (Headless UI `Combobox`) шукає ресурси на сервері із затримкою; використовується у формі та фільтрі бронювань

**Рівень 2**

- Перетягування: картки розділів на панелі змінюють порядок мишею, дотиком або клавіатурою (dnd-kit, `SortableSections`), порядок зберігається в `localStorage`
- Графіки: `BookingStats` (Recharts) показує бронювання за місяцями та топ-5 ресурсів за останніми 100 бронюваннями
- Нескінченне прокручування: `useInfiniteQuery` і `useInfiniteScroll` на `IntersectionObserver` довантажують сповіщення по 10
- Зображення: розділ «Вкладення» на сторінці бронювання (`Attachments`) перевіряє тип і розмір файлу, а `CropDialog` (react-easy-crop) дає обрізати 4:3 з масштабом і попереднім переглядом перед завантаженням
- Календар: `DateRangeFilter` (react-day-picker у Headless UI `Popover`) обирає період фільтра бронювань, тиждень починається з понеділка
- Rich text: редактор Tiptap (жирний, курсив, списки) для опису ресурсу. На сторінці ресурсу опис показує той самий редактор у режимі читання, а не `dangerouslySetInnerHTML`
- Анімації: CSS-анімація `page-in` при зміні сторінки (лише з `motion-safe`) і переходи Headless UI у вікнах і випадних списках

**Рівень 3** (виконано всі пункти)

- Розбиття коду: усі 18 сторінок завантажуються через `lazy()`, а важкі компоненти (`BookingStats`, `RichTextEditor`, `RichTextView`, `CropDialog`) — окремо, лише коли потрібні
- Розмір збірки: `rollup-plugin-visualizer` пише `stats.html`; Recharts, Tiptap, календар, dnd-kit і обрізання не потрапляють в основний файл
- PWA: `vite-plugin-pwa` з маніфестом українською, іконками та service worker, банер `OfflineBanner` без мережі. Вкладка, відкрита під час нового розгортання, перезавантажується один раз замість помилки
- Кешування запитів: TanStack Query (`staleTime` 30 с, спільні запити, `keepPreviousData`) і кеш service worker `public-api` лише для `/resources` і `/categories`
- SEO: опис, Open Graph і Twitter-теги в `index.html`, власний `<title>` на кожній сторінці, `robots.txt`, `sitemap.xml`
- CI/CD: `.github/workflows/client.yml` запускає lint, тести й збірку на кожну зміну `client/`, а розгортання на Vercel — лише після успішної перевірки на `main`
- Розгортання на Vercel (`client/vercel.json`: перенаправлення всіх адрес на `index.html`, довгий кеш для `/assets`)
- Фінальне тестування: 58 тестів клієнта, перевірка розгорнутої версії та Lighthouse, документація в `README.md` і `client/README.md`

Зміни в серверній частині:

- реєстрація надсилає адміністраторам подію `user:created`, тож список користувачів оновлюється сам;
- опис ресурсу обмежено 5000 символами;
- `scripts/seed.js` додає по 25 сповіщень кожному демонстраційному користувачу, а віддалену БД заповнює лише з власним паролем `SEED_PASSWORD` (від 12 символів), щоб відомий пароль `password123` не потрапив на робочий сервер.

Особливості реалізації порівняно з методичкою:

- Адреса сокета збігається з `VITE_API_URL`, бо API не має префікса `/api`, тому окремої `VITE_SOCKET_URL` немає. Сервер приймає лише `transports: ['websocket']`
- Події мають вигляд `{ seq, data }` і назви `<model>:<action>`, а замість `user:online/offline` — одна подія `presence`
- Сповіщення зберігаються в БД і завантажуються через TanStack Query, а не живуть у сховищі Zustand. Кнопки «прочитати всі» немає: API не має масового запиту, а окремий запит на кожне сповіщення швидко вичерпав би ліміт у 100 запитів
- Після повторного підключення сокета всі активні запити перезавантажуються замість відтворення пропущених подій за `seq`: для списків результат той самий
- Замість дошки задач із жорстко заданими даними перетягуються картки панелі, а графіки будуються з реальних бронювань
- API працює на іншому домені, тому правило кешу перевіряє origin і шлях, а не `startsWith('/api/')`
- `CORS_ORIGIN` на сервері замість `FRONTEND_URL`, кореневий `README.md` англійською, як і решта документації проєкту

Перевірка: lint, форматування й збірка без помилок, тести клієнта 58 з 58 (19 файлів), тести серверної частини 50 з 50. На розгорнутій версії перевірено пряме відкриття адреси, CORS, WebSocket через Render, оновлення списку без перезавантаження, ізоляцію даних двох користувачів, офлайн-режим і вміст кешу після виходу.

## Продуктивність

Lighthouse 12 на https://web-dev-labs-six.vercel.app:

| Режим | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Мобільний | 98 | 100 | 100 | 100 | 1.6 с | 0.076 | 50 мс |
| Десктоп | 100 | 100 | 100 | 100 | 0.4 с | 0 | 0 мс |

Основний файл JavaScript: 427.8 кБ (139.6 кБ gzip) проти 372.8 кБ (122.3 кБ gzip) після лабораторної 5. Приріст дали Socket.io-client і дзвіночок, які потрібні на кожній сторінці. Початкове завантаження разом із CSS — 146 кБ gzip. Найбільші відкладені частини: Tiptap 129 кБ gzip, Recharts 124 кБ, пошуковий список 34 кБ, календар 30 кБ.

## Ключові фрагменти коду

Одне з'єднання Socket.io на весь застосунок (`client/src/services/socket.ts`):

```ts
export const socket = io(import.meta.env.VITE_API_URL, {
  autoConnect: false,
  transports: ['websocket'],
});

export function connectSocket(token: string) {
  if (socket.active) socket.disconnect();
  socket.auth = { token };
  socket.connect();
}
```

Подія сервера оновлює потрібні списки (`client/src/hooks/useLiveUpdates.ts`):

```ts
const keysByModel = new Map([
  ['resource', ['resources', 'bookings']],
  ['category', ['categories', 'resources']],
  ['booking', ['bookings']],
  ['user', ['users', 'bookings']],
  ['notification', ['notifications']],
]);
// ...
const listener = (event: string) => {
  for (const key of keysByModel.get(event.split(':')[0]) ?? []) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
};
socket.onAny(listener);
```

Нескінченний список сповіщень (`client/src/pages/NotificationsPage.tsx`):

```tsx
const notifications = useInfiniteQuery({
  queryKey: ['notifications', 'list', { read }],
  queryFn: ({ pageParam, signal }) => getNotifications({ page: pageParam, read }, signal),
  initialPageParam: 1,
  getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
});
// ...
const sentinel = useInfiniteScroll(loadMore, hasNextPage && !isFetching && !isFetchNextPageError);
```

Service worker кешує лише публічні дані API (`client/src/utils/apiCache.ts`, `client/vite.config.ts`):

```ts
export function publicApiPattern(apiUrl: string): RegExp {
  const origin = new URL(apiUrl).origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${origin}/(resources|categories)(/[^/?#]*)?([?#]|$)`);
}
// vite.config.ts
runtimeCaching: [{
  urlPattern: publicApiPattern(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL),
  handler: 'NetworkFirst',
  options: { cacheName: 'public-api', networkTimeoutSeconds: 5,
             expiration: { maxEntries: 50, maxAgeSeconds: 5 * 60 } },
}],
```

Розгортання лише після успішних перевірок (`.github/workflows/client.yml`):

```yaml
deploy:
  needs: check
  if: github.event_name == 'push' && github.ref == 'refs/heads/main'
  steps:
    # ...
    - run: vercel pull --yes --environment=production --token=${{ secrets.VERCEL_TOKEN }}
    - run: vercel build --prod --token=${{ secrets.VERCEL_TOKEN }}
    - run: vercel deploy --prebuilt --prod --token=${{ secrets.VERCEL_TOKEN }}
```

## Скріншоти

![Скрін 1. Сповіщення в реальному часі після зміни бронювання адміністратором](./screenshots/lab6/live-notification.png)
Скрін 1. Сповіщення в реальному часі після зміни бронювання адміністратором

![Скрін 2. Онлайн-статус у таблиці користувачів](./screenshots/lab6/users-online.png)
Скрін 2. Онлайн-статус у таблиці користувачів

![Скрін 3. Сторінка сповіщень із табами](./screenshots/lab6/notifications.png)
Скрін 3. Сторінка сповіщень із табами

![Скрін 4. Випадний список ресурсів із пошуком](./screenshots/lab6/resource-picker.png)
Скрін 4. Випадний список ресурсів із пошуком

![Скрін 5. Календар вибору періоду](./screenshots/lab6/date-range.png)
Скрін 5. Календар вибору періоду

![Скрін 6. Редактор опису ресурсу](./screenshots/lab6/rich-text-editor.png)
Скрін 6. Редактор опису ресурсу

![Скрін 7. Обрізання зображення перед завантаженням](./screenshots/lab6/crop-dialog.png)
Скрін 7. Обрізання зображення перед завантаженням

![Скрін 8. Перетягування картки панелі та графіки](./screenshots/lab6/dashboard-drag.png)
Скрін 8. Перетягування картки панелі та графіки

![Скрін 9. Офлайн-режим на розгорнутій версії](./screenshots/lab6/offline.png)
Скрін 9. Офлайн-режим на розгорнутій версії

![Скрін 10. Lighthouse на мобільному](./screenshots/lab6/lighthouse-mobile.png)
Скрін 10. Lighthouse на мобільному

## Висновки

Самооцінка: 5

Обгрунтування: виконано всі 22 завдання трьох рівнів. Реалізовано оновлення в реальному часі з різними типами подій (зміни сутностей, сповіщення, онлайн-статус, завершення сесії), модальні вікна, таби, пошуковий список, перетягування, графіки, нескінченне прокручування, обрізання зображень, календар, редактор тексту та анімації. Застосунок працює як PWA з офлайн-режимом, має SEO-теги та відкладене завантаження важких бібліотек, отримав 98–100 балів у Lighthouse, розгортається на Vercel через GitHub Actions лише після тестів. Процес розгортання описано в `README.md`.
