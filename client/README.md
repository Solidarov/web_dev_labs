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

## Components

Shared components are in `src/components/common/`, one default export per file.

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

<label>
  Назва
  <Input name="name" placeholder="Переговорна кімната" />
</label>

<Card title="Переговорна кімната">
  <Badge variant="success">Доступна</Badge>
</Card>

<Loading />

<ErrorMessage message="Не вдалося завантажити дані" onRetry={reload} />
```

- `Button` has `type="button"` by default. Set `type="submit"` on the button that sends a form.
- `Button` can't be clicked while `isLoading` or `disabled` is set.
- `className` only adds classes, such as margins or width. It can't reliably replace a class the component already has.

Dates from the API are formatted with `formatDate` and `formatDateTime` from `src/utils/format.ts`, in Ukrainian and in the browser's time zone:

```ts
formatDateTime('2026-01-01T22:30:00Z'); // in Kyiv: 2 січня 2026 р. о 00:30
```

## Environment variables

| Variable        | Where it is set                       | Meaning                                         |
| --------------- | ------------------------------------- | ----------------------------------------------- |
| `VITE_API_URL`  | `.env.development`, `.env.production` | API address for `npm run dev` / `npm run build` |
| `VITE_APP_NAME` | `.env` (optional)                     | app name, `Booking` by default                  |

- Set the API address in the mode files, not in `.env`: `.env.development` and `.env.production` override `.env`.
- For a personal API address create `.env.development.local`; git ignores it.
- All `VITE_*` values end up in the public bundle, so never put secrets there.
