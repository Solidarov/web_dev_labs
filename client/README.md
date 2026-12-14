# Booking client

Web client for the booking service: a single-page app that works with the [Booking API](../README.md) from this repository.

## Technologies

- React 19, TypeScript 6
- React Router 8
- Vite 8
- Tailwind CSS 4
- ESLint, Prettier

## Setup

Requires Node.js 24 LTS and npm.

```bash
git clone https://github.com/Solidarov/web_dev_labs.git
cd web_dev_labs/client
npm install
cp .env.example .env
npm run dev          # http://localhost:5173
```

| Command           | What it does                        |
| ----------------- | ----------------------------------- |
| `npm run dev`     | development server with live reload |
| `npm run build`   | type check and build into `dist/`   |
| `npm run preview` | serves the built app locally        |
| `npm run lint`    | ESLint                              |
| `npm run format`  | formats the code with Prettier      |

## Environment variables

| Variable        | Where it is set                       | Meaning                                         |
| --------------- | ------------------------------------- | ----------------------------------------------- |
| `VITE_API_URL`  | `.env.development`, `.env.production` | API address for `npm run dev` / `npm run build` |
| `VITE_APP_NAME` | `.env` (optional)                     | app name, `Booking` by default                  |

- Set the API address in the mode files, not in `.env`: `.env.development` and `.env.production` override `.env`.
- For a personal API address create `.env.development.local`; git ignores it.
- All `VITE_*` values end up in the public bundle, so never put secrets there.
