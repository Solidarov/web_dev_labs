# WebSocket API (Socket.io)

Сервер реального часу працює на тій самій адресі, що й REST API (наприклад, `http://localhost:3000` або `https://<сервіс>.onrender.com`). Потрібен клієнт `socket.io-client` версії 4, звичайний `WebSocket` браузера не підійде.

## Підключення

```js
const { io } = require('socket.io-client');

const socket = io('http://localhost:3000', {
  auth: { token: accessToken }, // access token з POST /auth/login
  transports: ['websocket'], // сервер приймає лише websocket (без long-polling)
});

let lastSeq = 0;
socket.on('connect', () => console.log('connected'));
socket.on('connect_error', (err) => console.log(err.message)); // unauthorized / too many connections
socket.on('notification', ({ seq, data }) => {
  lastSeq = seq;
  console.log(data.priority, data.message);
});
socket.emit('room:join', `resource:${resourceId}`, (res) => console.log(res)); // { ok: true }
```

- Токен передається в `auth.token`. Для Postman можна передати його в заголовку `token`.
- Транспорт лише `websocket`: з кількома екземплярами сервера long-polling потребує «липких» сесій, яких Render не має.

### Помилки підключення (`connect_error`)

| `err.message` | Причина |
| --- | --- |
| `unauthorized` | токена немає, він недійсний або прострочений |
| `too many connections` | у користувача вже відкрито 5 з'єднань |

### Закінчення терміну дії токена

Коли access token спливає, сервер надсилає `auth:expired` і розриває з'єднання. Клієнт оновлює токен через `POST /auth/refresh` і підключається знову з новим `auth.token`. Зміна або скидання пароля також розриває всі з'єднання користувача.

## Кімнати

| Кімната | Хто в ній | Як потрапити |
| --- | --- | --- |
| `user:<id>` | усі з'єднання користувача | автоматично |
| `all` | усі користувачі | автоматично |
| `admins` | адміністратори | автоматично (роль `admin`) |
| `resource:<uuid>` | ті, хто стежить за ресурсом | `room:join` / `room:leave` |

Клієнт може приєднатися чи вийти лише з `resource:<uuid>`. Будь-яка інша кімната повертає `{ error: 'Forbidden room' }`.

## Події від сервера

Усі події, крім `presence`, `auth:expired` і `ws:error`, мають вигляд `{ seq, data }`. `seq` — порядковий номер події, його потрібно зберігати для відновлення.

| Подія | Хто отримує | `data` |
| --- | --- | --- |
| `booking:created` / `updated` / `deleted` | власник (`user:<id>`) і `admins` | повне бронювання з `resource: { id, name }` і `user: { id, name }` |
| те саме | `resource:<uuid>` | лише `{ id, resourceId, startTime, endTime }` |
| `resource:created` / `updated` / `deleted` | `all` | ресурс |
| `category:created` / `updated` / `deleted` | `all` | категорія |
| `user:created` / `updated` / `deleted` | `admins` | користувач (без пароля) |
| `notification` | `user:<id>` | сповіщення |
| `presence` | `all` | `{ userId, online }` |
| `auth:expired` | одне з'єднання | без даних |
| `ws:error` | одне з'єднання | `{ error: 'Too many events' }` |

Кімната ресурсу отримує скорочене бронювання, бо до неї може приєднатися будь-хто: вона дізнається лише, що слот зайнятий, але не хто його забронював.

Приклади:

```json
// booking:created у кімнаті resource:<uuid>
{ "seq": 41, "data": { "id": "…", "resourceId": "…", "startTime": "2030-01-15T10:00:00.000Z", "endTime": "2030-01-15T11:30:00.000Z" } }

// notification
{ "seq": 42, "data": { "id": "…", "userId": "…", "message": "Booking confirmed", "type": "booking", "priority": "normal", "read": false, "createdAt": "2026-12-09T10:00:00.000Z" } }

// presence
{ "userId": "…", "online": true }
```

Типи сповіщень: `booking`, `security`, `system`. Пріоритети: `low`, `normal`, `high`. Сповіщення генеруються, коли:
- створено бронювання (`booking`, `normal`);
- адміністратор змінив або скасував чуже бронювання (`booking`, `high`);
- змінено або скинуто пароль (`security`, `high`);
- адміністратор надіслав масове сповіщення через `POST /notifications` (`202`, обробляється чергою).

## Події від клієнта

Усі події підтримують підтвердження (ack). Помилка завжди має вигляд `{ error }`.

| Подія | Аргументи | Відповідь |
| --- | --- | --- |
| `room:join` | `'resource:<uuid>'` | `{ ok: true }` або `{ error: 'Forbidden room' }` |
| `room:leave` | `'resource:<uuid>'` | `{ ok: true }` або `{ error: 'Forbidden room' }` |
| `events:sync` | `since` (останній отриманий `seq`) | `{ events: [{ seq, name, data }], hasMore }` або `{ error: 'Invalid since' }` |
| `presence:list` | — | `{ users: [userId, …] }` |

## Обмеження частоти

Одне з'єднання може надіслати не більше 30 подій за 10 секунд (`WS_RATE_LIMIT`). Понад ліміт подія не обробляється: ack отримує `{ error: 'Too many events' }`, а клієнт — подію `ws:error`. На одного користувача дозволено не більше 5 з'єднань.

## Відновлення після розриву

Події зберігаються в базі (таблиця `Event`) 24 години. Щоб отримати пропущене:

1. Зберігайте `seq` з кожної отриманої події.
2. Після повторного підключення спочатку знову приєднайтеся до потрібних `resource:<uuid>`. `events:sync` повертає події лише для кімнат, у яких з'єднання перебуває зараз.
3. Викликайте `events:sync` з останнім `seq`, доки `hasMore` дорівнює `true`:

```js
socket.on('connect', async () => {
  await socket.emitWithAck('room:join', `resource:${resourceId}`);
  let res;
  do {
    res = await socket.emitWithAck('events:sync', lastSeq);
    for (const e of res.events ?? []) {
      lastSeq = e.seq;
      handle(e.name, e.data);
    }
  } while (res.hasMore);
});
```

Сповіщення також доступні через REST: `GET /notifications?read=false`.

## Відомі обмеження

- Якщо бронювання перенесли на інший ресурс або іншому власнику, стара кімната ресурсу та старий власник про це не дізнаються.
- Події старші за 24 години видаляються, і `events:sync` їх не поверне.
- Якщо дві перші вкладки користувача підключаються одночасно, подія `presence` з `online: true` може не надійти. `presence:list` при цьому показує правильний список.
- Власник або адміністратор, який також стежить за кімнатою ресурсу, під час `events:sync` отримає подію двічі: повну і скорочену.
