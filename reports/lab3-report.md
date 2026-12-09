# Звіт з лабораторної роботи 3

## Тема роботи: Взаємодія в реальному часі та фіналізація серверної частини

Здобувач освіти: Нестерук Павло Романович
Група: ІПЗ-41
GitHub репозиторій: https://github.com/Solidarov/web_dev_labs
Рівень складності: 3

Розгорнутий застосунок: https://booking-api-ye7w.onrender.com (Swagger — `/docs`, стан — `/health`)

## Реалізований функціонал

У системі бронювання в реальному часі оновлюються доступність ресурсів, сповіщення, зміни ресурсів, категорій і користувачів, а також онлайн-статус.

**Рівень 1**

- Socket.io 4 підключено до HTTP-сервера в `src/server.js`, логіка — у `src/socket/`. Клієнт підключається через `socket.io-client`, сервер приймає лише транспорт WebSocket
- Кімнати: `user:<id>`, `all` і `admins` призначаються автоматично, а клієнт сам може приєднатися лише до `resource:<uuid>` (`room:join` / `room:leave`), інші кімнати дають `{ error: 'Forbidden room' }`
- Оновлення бронювань у реальному часі: `booking:created` / `updated` / `deleted` отримують власник і адміністратори (повний запис), а кімната ресурсу — лише слот `{ id, resourceId, startTime, endTime }`
- Сповіщення: таблиця `Notification`, маршрути `GET`, `PATCH` (`{ read: true }`) і `DELETE /notifications`, нове сповіщення одразу надходить у `user:<id>` подією `notification`
- Оптимізація повільних запитів: журнал SQL Prisma (`SLOW_QUERY_MS`), `EXPLAIN ANALYZE`, індекси
- Розгортання: Render (вебсервіс і Redis), PostgreSQL на Neon

**Рівень 2**

- JWT-автентифікація з'єднань: токен з `handshake.auth.token`, без нього — `unauthorized`. Коли токен спливає, сервер надсилає `auth:expired` і розриває з'єднання, а зміна пароля розриває всі з'єднання користувача
- Сповіщення з типами (`booking`, `security`, `system`) і пріоритетами (`low`, `normal`, `high`), фільтри `read`, `type`, `priority`. Генеруються при створенні бронювання, зміні чи скасуванні його адміністратором і зміні пароля
- Оновлення для всіх сутностей: `crud.js` надсилає `entityChanged` на `eventBus`, а мапа `audience` визначає отримувачів (ресурси й категорії — `all`, користувачі — `admins`)
- Онлайн-статус: подія `presence` `{ userId, online }` при першому підключенні та останньому відключенні користувача, `presence:list` повертає список онлайн
- Відновлення пропущених подій: кожна подія зберігається в таблиці `Event` з номером `seq`, після перепідключення клієнт викликає `events:sync` з останнім `seq` і отримує пропущене для своїх кімнат
- Комплексна оптимізація: індекси, eager loading, кешування, перевірка N+1

**Рівень 3** (виконано всі пункти)

- Горизонтальне масштабування: `@socket.io/redis-adapter`, онлайн-статус і ліміт з'єднань рахуються через `fetchSockets()` адаптера, а не в пам'яті процесу
- Rate limiting WebSocket: до 30 подій за 10 секунд на з'єднання (`ws:error` понад ліміт) і до 5 з'єднань на користувача
- Черга BullMQ: лист відновлення пароля (3 спроби), масові сповіщення (`POST /notifications` для `admin` відповідає 202, задача створює всі записи одним запитом) і щогодинне видалення подій, старших за 24 години
- Кешування в Redis: списки ресурсів і категорій на 60 секунд, заголовок `X-Cache: HIT/MISS`, інвалідація через номер версії в ключі
- Моніторинг: `GET /health` (БД і Redis), `GET /metrics` у форматі Prometheus (запити, тривалість, WebSocket-з'єднання, задачі черги; у production потрібен `METRICS_TOKEN`), кожен запит пишеться в журнал одним JSON-рядком
- Автомасштабування: безкоштовний тариф його не має, тому в `render.yaml` підготовлено закоментований блок `scaling`, налаштування описано в README
- Документація WebSocket API: `docs/websocket.md` (підключення, кімнати, усі події з прикладами, ліміти, відновлення після розриву)

## Архітектурні рішення

Діаграма компонентів наведена в README.

- `eventBus` відокремлює функціональність: `crud.js` повідомляє про зміни, а WebSocket, сповіщення й кеш реагують самі, тож контролери змінювати не довелося
- Подія спершу зберігається, потім надсилається, тому все пропущене можна відновити за `seq`
- Кімната ресурсу, до якої може приєднатися будь-хто, не отримує приватних даних бронювання
- Лише транспорт WebSocket, бо long-polling за кількох екземплярів потребує «липких» сесій, яких Render не має
- Сервер не зберігає стан у пам'яті (кімнати — у Redis, події й дані — у PostgreSQL), тож екземплярів може бути кілька
- Відмова Redis не зупиняє запити: тайм-аут 2 секунди, кеш читає з БД, черга повертає 503

## Оптимізація бази даних

Запити було знайдено через журнал Prisma і виміряно `EXPLAIN ANALYZE` на тестовій БД зі згенерованими даними (100 тис. бронювань, по 50 тис. записів журналу та сповіщень). Індекси додано міграцією `add_query_indexes`.

| Запит | Індекс | До | Після |
| ----- | ------ | -- | ----- |
| `GET /bookings` (власні) | `Booking(userId, startTime)` | Seq Scan, 7.08 мс | Index Scan, 0.33 мс |
| `GET /bookings?resourceId=&from=&to=` | `Booking(resourceId, startTime)` | Seq Scan, 7.80 мс | Index Scan, 0.19 мс |
| `GET /logs` (нові першими) | `ActionLog(createdAt)` | Seq Scan + сортування, 137 мс | Index Scan Backward, 0.15 мс |
| `GET /notifications?read=false` | `Notification(userId, read, createdAt)` | — | Index Scan Backward, 0.16 мс |

- Складений індекс обслуговує і фільтр, і сортування, тому спершу йде колонка рівності, потім колонка сортування. Індексувалися лише колонки з реальних `WHERE` і `ORDER BY`, бо індекси сповільнюють запис
- N+1 немає: списки ресурсів і бронювань виконують 4 SQL-запити і на 10, і на 100 рядків
- Eager loading: бронювання одразу містять ресурс (`include: { resource: { select: { id, name } } }`)
- Розмір пулу з'єднань задається `DB_POOL_MAX` (5 на Render)

## Розгортання

- Render Blueprint (`render.yaml`): вебсервіс і Key Value (Redis) на безкоштовному тарифі. PostgreSQL — Neon, бо база Render видаляється через 30 днів
- `JWT_SECRET` і `METRICS_TOKEN` генерує Render, `DATABASE_URL` та інші секрети задаються в панелі й не зберігаються в репозиторії
- Збирання `npm ci --include=dev`, запуск `npx prisma migrate deploy && node src/server.js`. `migrate deploy` лише застосовує готові міграції, а `migrate dev` створює нові й призначений для розробки
- Обмеження безкоштовного тарифу: сервіс засинає після 15 хвилин (холодний старт до хвилини, клієнти перепідключаються і викликають `events:sync`), файлова система тимчасова (вкладення зникають після перезапуску), Redis без збереження на диск, один екземпляр

Перевірка розгорнутого сервісу пройшла успішно: REST-маршрути, кеш, коди помилок, а також WebSocket-автентифікація, кімнати, онлайн-статус, `events:sync` і ліміт з'єднань.

Особливості реалізації порівняно з методичкою:

- Події надсилаються через `eventBus`, а не з контролерів через `req.app.get('io')`
- Замість `FRONTEND_URL` використано наявний `CORS_ORIGIN`
- Redis для розробки й тестів — окремі Docker-контейнери, бо pub/sub Socket.io не враховує номер бази Redis

Тестування: 45 інтеграційних тестів (`node:test`, `supertest`, `socket.io-client`) на окремих тестових PostgreSQL і Redis, усі проходять. Покриття `src/`: 96.96% рядків, 88.97% гілок, 92.39% функцій.

## Ключові фрагменти коду

Автентифікація, кімнати та закінчення терміну токена (`src/socket/index.js`):

```js
io.use(async (socket, next) => {
  try {
    socket.user = verifyAccessToken(socket.handshake.auth?.token ?? socket.handshake.headers.token);
  } catch {
    return next(new Error('unauthorized'));
  }
  const open = await withTimeout(io.in(`user:${socket.user.id}`).fetchSockets()).catch(() => []);
  if (open.length >= MAX_SOCKETS_PER_USER) return next(new Error('too many connections'));
  next();
});

io.on('connection', (socket) => {
  const { id, role, exp } = socket.user;
  socket.join([`user:${id}`, 'all', ...(role === 'admin' ? ['admins'] : [])]);
  const expiry = setTimeout(() => {
    socket.emit('auth:expired');
    socket.disconnect(true);
  }, exp * 1000 - Date.now());
  socket.on('disconnect', () => clearTimeout(expiry));
  socket.use(rateLimit());
  // ...
});
```

Збереження події та вибір отримувачів (`src/socket/events.js`):

```js
const publish = async (io, rooms, name, data, except = []) => {
  const { seq } = await prisma.event.create({ data: { rooms, name, payload: data } });
  io.to(rooms).except(except).emit(name, { seq, data });
};

const audience = {
  resource: (r) => [[['all'], r]],
  booking: (b) => {
    const owners = [`user:${b.userId}`, 'admins'];
    const { id, resourceId, startTime, endTime } = b;
    return [
      [owners, b],
      [[`resource:${resourceId}`], { id, resourceId, startTime, endTime }, owners],
    ];
  },
  // ...
};
```

Відновлення пропущених подій (`src/socket/events.js`):

```js
const events = await prisma.event.findMany({
  where: { seq: { gt: since }, rooms: { hasSome: [...socket.rooms] } },
  orderBy: { seq: 'asc' },
  take: SYNC_PAGE + 1,
});
ack({ events: events.slice(0, SYNC_PAGE), hasMore: events.length > SYNC_PAGE });
```

Сповіщення за подіями (`src/utils/notify.js`):

```js
eventBus.on('entityChanged', ({ model, action, data, by }) => {
  if (model !== 'booking') return;
  if (action === 'created')
    return notifySafe(data.userId, { message: 'Booking confirmed', type: 'booking' });
  if (by !== data.userId)
    notifySafe(data.userId, { message: changedByAdmin[action], type: 'booking', priority: 'high' });
});
```

Кеш з інвалідацією через версію (`src/utils/cache.js`):

```js
const version = (await redis.get(VERSION_KEY)) ?? 0;
const key = `cache:list:${model}:v${version}:${params}`;
// ...
const invalidate = () => redis.incr(VERSION_KEY).catch(logError);
```

## Скріншоти

![Скрін 1. Сервіси на Render](./screenshots/lab3/render_dashboard.png)
Скрін 1. Сервіси на Render

![Скрін 2. Перевірка стану розгорнутого сервісу](./screenshots/lab3/health.png)
Скрін 2. Перевірка стану розгорнутого сервісу

![Скрін 3. Підключення WebSocket з токеном](./screenshots/lab3/ws_connect.png)
Скрін 3. Підключення WebSocket з токеном

![Скрін 4. Подія бронювання в кімнаті ресурсу](./screenshots/lab3/ws_booking_event.png)
Скрін 4. Подія бронювання в кімнаті ресурсу

![Скрін 5. Сповіщення в реальному часі](./screenshots/lab3/ws_notification.png)
Скрін 5. Сповіщення в реальному часі

![Скрін 6. Відновлення пропущених подій](./screenshots/lab3/ws_sync.png)
Скрін 6. Відновлення пропущених подій

![Скрін 7. Масове сповіщення через чергу](./screenshots/lab3/batch_notify.png)
Скрін 7. Масове сповіщення через чергу

![Скрін 8. Відповідь із кешу](./screenshots/lab3/cache_hit.png)
Скрін 8. Відповідь із кешу

![Скрін 9. Метрики Prometheus](./screenshots/lab3/metrics.png)
Скрін 9. Метрики Prometheus

![Скрін 10. Результат запуску тестів](./screenshots/lab3/tests.png)
Скрін 10. Результат запуску тестів

## Висновки

Самооцінка: 5

Обгрунтування: усі пункти рівнів 1, 2 і 3 виконано: WebSocket з JWT, кімнатами, оновленнями всіх сутностей, онлайн-статусом і відновленням подій; сповіщення з типами, пріоритетами та масовою розсилкою через чергу; Redis-адаптер, обмеження частоти подій і кешування; оптимізація БД, підтверджена `EXPLAIN ANALYZE`; моніторинг і метрики; застосунок розгорнуто на Render; 45 тестів проходять.
