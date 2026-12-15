# Booking API

Booking service with a REST API and real-time updates: Node.js, Express 5, Prisma 7, PostgreSQL, Redis, Socket.io, BullMQ.

The web client (React, TypeScript) is in [client/](client/README.md).

## Setup
```
cp .env.example .env
npm install      # also generates the Prisma client
npm start        # starts dev DB + Redis (docker), applies migrations, runs on http://localhost:3000
npm test         # starts test DB + Redis (docker), applies migrations, runs the tests
```
- `npm run dev` is `start` with auto-restart; `npm run db:stop` stops all containers.
- All environment variables are described in `.env.example`.
- First admin: register via `/auth/register`, then `npm run make-admin -- <email>`.
- Demo data and test accounts (local DB only): `npm run db:seed`, see [client/README.md](client/README.md#test-accounts).
- Schema change: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>`.

## API documentation
- REST: Swagger UI at `/docs` (raw OpenAPI JSON at `/docs.json`).
- WebSocket: [docs/websocket.md](docs/websocket.md). Connect with `io(url, { auth: { token: accessToken }, transports: ['websocket'] })`.
- Monitoring: `GET /health` (DB + Redis), `GET /metrics` (Prometheus).

## Architecture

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

## Deployment
`render.yaml` is a Render Blueprint: a free web service and a free Key Value (Redis) instance. PostgreSQL is hosted on Neon.
Set `DATABASE_URL`, `CORS_ORIGIN`, `APP_URL` and `SMTP_*` in the Render dashboard; `JWT_SECRET` and `METRICS_TOKEN` are generated, `REDIS_URL` comes from the Key Value service. Migrations run on every start.
Autoscaling needs a paid plan: uncomment the `scaling` block in `render.yaml`.
