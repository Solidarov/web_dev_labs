# Booking

> Full-stack web application on React and Node.js

- **Client:** https://web-dev-labs-six.vercel.app
- **API:** https://booking-api-ye7w.onrender.com (Swagger UI at [`/docs`](https://booking-api-ye7w.onrender.com/docs))

The API runs on Render's free plan and sleeps after 15 minutes without traffic, so the first request after a pause can take up to a minute.

## Description

A booking service for shared university resources: meeting rooms, lecture halls, labs, equipment, sports facilities and coworking desks.

- **Users** find resources by name or category, book a time slot and attach images to their bookings. They see their own bookings and get notifications.
- **Administrators** manage resources, categories and users, and see all bookings.
- **Live updates:** changes show up in every open window without a reload, and the app keeps working offline with the data it has already loaded.

## Features

### Server

- ✅ REST API on Node.js + Express 5, generic CRUD routes with search, filters, sorting and pagination
- ✅ PostgreSQL with Prisma ORM 7, migrations
- ✅ JWT authentication: short-lived access tokens, refresh tokens with rotation (each one works once), roles `user` and `admin`
- ✅ Password change and reset by email (SMTP, sent from a BullMQ background queue)
- ✅ WebSocket (Socket.io): live changes, notifications, online status, resource rooms, replay of missed events; Redis adapter for several instances
- ✅ File service: booking attachments (Multer, type and size checks)
- ✅ Notifications stored in the database
- ✅ Redis cache for public lists, rate limiting, security headers (helmet), CORS
- ✅ API documentation (Swagger / OpenAPI), WebSocket docs in [docs/websocket.md](docs/websocket.md)
- ✅ Monitoring: `GET /health`, Prometheus metrics at `GET /metrics`, request and action logs

### Client

- ✅ React 19 + TypeScript, Vite, every page loaded lazily
- ✅ Authentication: login, registration, automatic token refresh, protected and admin-only routes
- ✅ CRUD pages for resources, categories, bookings and users
- ✅ Live updates through Socket.io: lists refresh on changes, toast and badge for new notifications, online status of users
- ✅ Notifications page with tabs and infinite scroll
- ✅ Forms with React Hook Form + Zod, search, filters, sorting and pagination kept in the URL
- ✅ Advanced components: resource picker with search (Headless UI Combobox), date range calendar (react-day-picker), rich text editor (Tiptap), modal dialogs, image upload with cropping (react-easy-crop)
- ✅ Dashboard with charts (Recharts) and cards reordered by drag and drop (dnd-kit), order saved per browser
- ✅ PWA: installable, works offline with cached public data and an offline banner
- ✅ SEO: meta and Open Graph tags, a title per page, `robots.txt`, `sitemap.xml`
- ✅ Responsive layout (phone drawer), light and dark theme, accessible markup
- ✅ Tests with Vitest and Testing Library; CI/CD with GitHub Actions and Vercel

## Technologies

### Server

- Node.js 24 LTS
- Express 5
- PostgreSQL 15 (Neon in production)
- Prisma ORM 7
- Socket.io 4 with the Redis adapter
- Redis (cache, Socket.io adapter, BullMQ queue)
- JWT + Argon2id password hashing
- Zod (validation), Multer (files), Nodemailer (email)
- Swagger UI, prom-client
- Docker Compose for the local databases

### Client

- React 19, TypeScript 6
- Vite 8, vite-plugin-pwa
- Tailwind CSS 4
- React Router 8
- Axios
- Socket.io-client
- Zustand (client state) and TanStack Query (server data)
- React Hook Form + Zod
- Headless UI, react-day-picker, Tiptap, react-easy-crop
- Recharts (charts), dnd-kit (drag and drop)
- Vitest, Testing Library, jsdom

## Setup

### Requirements

- Node.js 24 LTS and npm
- Docker (PostgreSQL and Redis run in containers)

### Server

```bash
git clone https://github.com/Solidarov/web_dev_labs.git
cd web_dev_labs

cp .env.example .env   # works as is for local development
npm install            # also generates the Prisma client
npm start              # starts the dev DB and Redis, applies migrations, runs on http://localhost:3000
npm run db:seed        # optional: demo data and test accounts
```

- `npm run dev` is `start` with auto-restart; `npm run db:stop` stops all containers.
- All environment variables are described in [.env.example](.env.example).
- First admin without the seed: register, then `npm run make-admin -- <email>`.
- Schema change: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>`.

### Client

```bash
cd client
npm ci
npm run dev    # http://localhost:5173, the origin the local API allows
```

The client needs no `.env` for local work: `VITE_API_URL` is set in `client/.env.development` (`http://localhost:3000`) and `client/.env.production` (the Render URL). More in [client/README.md](client/README.md).

## Deployment

```mermaid
flowchart LR
  Dev([git push main]) --> GA[GitHub Actions<br/>lint, test, build]
  GA -- deploy --> Vercel[Vercel<br/>static client]
  Dev --> Render[Render<br/>API + Redis]
  Browser([Browser]) --> Vercel
  Browser -- HTTPS, WebSocket --> Render
  Render --> Neon[(Neon<br/>PostgreSQL)]
```

### Server

Deployed on Render from the [render.yaml](render.yaml) Blueprint: a free web service and a free Key Value (Redis) instance. PostgreSQL is hosted on Neon. Migrations run on every start.

URL: https://booking-api-ye7w.onrender.com

### Client

Deployed on Vercel (project Root Directory `client`). Every push to `main` that changes `client/` runs [.github/workflows/client.yml](.github/workflows/client.yml):

- **`check` job:** lint, tests and build;
- **`deploy` job:** runs only if `check` passes, and deploys to Vercel with the Vercel CLI.

Vercel's own Git deployments are turned off in [client/vercel.json](client/vercel.json), so each push deploys once. The same file rewrites every path to `index.html`, which makes deep links work.

URL: https://web-dev-labs-six.vercel.app

### Environment variables

| Where          | Variable                                             | Value                                                                                      |
| -------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Render         | `DATABASE_URL`                                       | Neon connection string                                                                     |
| Render         | `CORS_ORIGIN`                                        | the client URL, `https://web-dev-labs-six.vercel.app` (one origin, no trailing slash)      |
| Render         | `APP_URL`                                            | the client URL, used in password reset emails                                              |
| Render         | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`   | mail server                                                                                |
| Render         | `JWT_SECRET`, `METRICS_TOKEN`                        | generated by the Blueprint                                                                 |
| Render         | `REDIS_URL`                                          | taken from the Key Value service                                                           |
| Render         | `NODE_ENV`, `DB_POOL_MAX`                            | set in `render.yaml`                                                                       |
| Client         | `VITE_API_URL`                                       | API URL without a trailing slash, in `client/.env.production`; Socket.io uses the same URL |
| GitHub secrets | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Vercel token and the ids from `npx vercel link`                                            |

`VITE_*` values end up in the public bundle, so they hold no secrets.

Order of setup:

1. Deploy the API on Render and note its URL.
2. Put that URL into `client/.env.production`.
3. Create the Vercel project and the GitHub secrets.
4. Set `CORS_ORIGIN` and `APP_URL` on Render to the Vercel URL.

## Project structure

### Server

```
├── src/
│   ├── controllers/    # request handlers
│   ├── routes/         # API routes
│   ├── models/         # Zod schemas of requests
│   ├── socket/         # Socket.io: auth, rooms, events, presence
│   ├── utils/          # CRUD helpers, auth, cache, queue, mailer, uploads, errors
│   ├── generated/      # Prisma client (generated)
│   ├── app.js          # Express app
│   └── server.js       # HTTP + Socket.io server
├── prisma/             # schema.prisma and migrations
├── scripts/            # DB start, seed, make-admin
├── tests/              # API, socket and queue tests
├── docs/               # WebSocket documentation
├── uploads/            # booking attachments (local)
└── render.yaml         # Render Blueprint
```

### Client

```
client/
├── src/
│   ├── components/     # common/, data/, layout/, booking/, dashboard/, editor/
│   ├── pages/          # one component per route
│   ├── hooks/          # list params, sockets, live updates, infinite scroll, theme
│   ├── services/       # Axios instance, API requests, Socket.io client
│   ├── stores/         # Zustand: session, online users, dashboard order
│   ├── schemas/        # Zod schemas
│   ├── types/          # TypeScript types
│   ├── utils/          # formatting, errors, rich text, image crop, stats
│   └── test/           # test setup and helpers
├── public/             # icons, robots.txt, sitemap.xml
└── vercel.json
```

### Architecture of the server

```mermaid
flowchart LR
  Client([Client])
  subgraph Server["Node.js instance"]
    App["app.js<br/>Express routes"]
    Socket["socket/<br/>Socket.io"]
    Bus{{eventBus}}
    Worker["queue.js<br/>BullMQ worker"]
  end
  DB[(PostgreSQL)]
  Redis[(Redis)]

  Client -- HTTP --> App
  Client <-- WebSocket --> Socket
  App -- Prisma --> DB
  App -- entityChanged, notification --> Bus
  Bus --> Socket
  Bus -- jobs --> Worker
  Socket -- events table --> DB
  Socket -- adapter --> Redis
  App -- list cache --> Redis
  Worker --> Redis
```

## Screenshots

### Home page

![Home page](reports/screenshots/lab4/home_light.png)

### Dashboard

Chart of the last 100 bookings and cards that can be reordered by drag and drop.

![Dashboard](reports/screenshots/lab6/dashboard.png)
![Dragging a card](reports/screenshots/lab6/dashboard-drag.png)

### CRUD interface

![Resources with search](reports/screenshots/lab5/resources-search.png)
![Bookings table](reports/screenshots/lab5/bookings-table-admin.png)

### Real-time updates

A change made by an administrator arrives as a toast and a badge on the bell; the users table shows who is online.

![Live notification](reports/screenshots/lab6/live-notification.png)
![Online status](reports/screenshots/lab6/users-online.png)
![Notifications page](reports/screenshots/lab6/notifications.png)

### Advanced components

![Resource picker](reports/screenshots/lab6/resource-picker.png)
![Date range calendar](reports/screenshots/lab6/date-range.png)
![Rich text editor](reports/screenshots/lab6/rich-text-editor.png)
![Image crop dialog](reports/screenshots/lab6/crop-dialog.png)

### Offline and phone

![Offline banner on the live site](reports/screenshots/lab6/offline.png)
![Notifications on a phone, dark theme](reports/screenshots/lab6/notifications-phone-dark.png)

## Test accounts

For the live site:

```
Email: user@example.com
Password: 2FkbokWwtZLNTt
```

The account has bookings and notifications. To try the admin pages, run the project locally with `npm run db:seed`: it creates `admin@example.com`, `user@example.com` and `user2@example.com` with the password `password123`.

## Performance

Measured with Lighthouse 12 on the live site (home page, guest):

|         | Performance | Accessibility | Best Practices | SEO |
| ------- | ----------- | ------------- | -------------- | --- |
| Mobile  | 98          | 100           | 100            | 100 |
| Desktop | 100         | 100           | 100            | 100 |

- **Initial load (gzip):** 146 kB, of which 139.6 kB is JavaScript and 6.4 kB CSS. Charts, the editor, the calendar, cropping, drag and drop and dialogs load only with the pages that use them.
- **Mobile:** LCP 1.6 s, CLS 0.076, TBT 50 ms.
- **Desktop:** LCP 0.4 s, CLS 0, TBT 0 ms.
- **INP:** Lighthouse's page-load audit doesn't measure INP, so TBT stands in for it.

![Lighthouse, mobile](reports/screenshots/lab6/lighthouse-mobile.png)

`npm run build` in `client/` also writes `client/stats.html`, a map of what each bundle is made of.

## Security

- Short-lived JWT access tokens; refresh tokens are stored hashed, rotated on every use and work only once
- Argon2id password hashing
- CORS limited to the client's origin, for both HTTP and WebSocket
- Every request validated with Zod on the server; forms validated on the client too
- No SQL injection: all queries go through Prisma
- XSS: React escapes output; rich text is never inserted as raw HTML but shown through the editor's read-only mode, which keeps only its own formatting; helmet sets security headers
- Rate limiting on the API and stricter on login and registration; a limit on socket events and connections per user
- Users see and change only their own bookings and attachments; admin routes check the role on the server
- The offline cache holds only public data (resources and categories), never tokens or personal data

## API documentation

- REST: Swagger UI at [`/docs`](https://booking-api-ye7w.onrender.com/docs), raw OpenAPI at `/docs.json`.
- WebSocket: [docs/websocket.md](docs/websocket.md). Connect with `io(url, { auth: { token: accessToken }, transports: ['websocket'] })`.
- Monitoring: `GET /health` (DB and Redis), `GET /metrics` (Prometheus, needs `METRICS_TOKEN` in production).

## Testing

```bash
# Server: starts the test DB and Redis in Docker, then runs the API, socket and queue tests
npm test

# Client: components, hooks and utilities with Vitest and Testing Library
cd client
npm test
```

## Author

**Pavlo Nesteruk**

- GitHub: [@Solidarov](https://github.com/Solidarov)
