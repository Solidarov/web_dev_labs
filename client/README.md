# Booking client

Web client for the [Booking API](../README.md): a single-page app built with React 19, TypeScript, Vite, Tailwind CSS 4, React Router 8 and Axios.

## Setup

Requires Node.js 24 LTS and npm. The client calls the API at `http://localhost:3000`, so [start the backend](../README.md#setup) first.

```bash
cd client
npm install
cp .env.example .env
npm run dev          # http://localhost:5173
```

Keep port 5173: the API accepts requests only from the address in its `CORS_ORIGIN`.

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

- The mode files override `.env`, so don't set the API address there. For a personal address use `.env.development.local`.
- All `VITE_*` values end up in the public bundle: never put secrets there.

## Structure

```
src/
├── components/
│   ├── common/      # reusable UI components
│   └── layout/      # header, footer and the page frame
├── constants/       # app name, navigation links
├── hooks/           # custom hooks (theme)
├── pages/           # one component per route
├── services/        # Axios instance and API requests
├── types/           # types of API responses
├── utils/           # date formatting, error messages
├── App.tsx          # routes
└── main.tsx         # entry point
```

Imports use the `@/` alias, which points to `src/`.

## Components

| Component      | Props (default first)                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| `Button`       | `variant`: `primary`, `secondary`, `danger`; `size`: `md`, `sm`, `lg`; `isLoading`; any `<button>` attribute |
| `Input`        | any `<input>` attribute, including `ref`                                                                     |
| `Card`         | `title` (optional), `className`, `children`                                                                  |
| `Badge`        | `variant`: `neutral`, `primary`, `success`, `warning`, `danger`; `className`, `children`                     |
| `Loading`      | none                                                                                                         |
| `ErrorMessage` | `message`; `onRetry` (optional) adds a retry button                                                          |

```tsx
<Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>Видалити</Button>

<Card title="Переговорна кімната">
  <Badge variant="success">Доступна</Badge>
</Card>

<ErrorMessage message="Не вдалося завантажити дані" onRetry={reload} />
```

- `Button` has `type="button"` by default: set `type="submit"` on the button that sends a form.
- `className` only adds classes, such as margins; it can't reliably replace existing ones.

## API requests

Pages call functions from `src/services/`, never Axios directly. `getErrorMessage` turns any failed request into text for the user:

```ts
getResources({ limit: 6 })
  .then(({ data }) => setResources(data))
  .catch((err) => setError(getErrorMessage(err)));
```

The Axios instance in `src/services/api.ts` adds the access token to requests and removes it after a 401 response, except for `/auth/*`. Don't log Axios errors: they contain the token.
