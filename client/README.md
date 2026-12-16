# Booking client

Web client for the [Booking API](../README.md): users find resources and book them; admins manage resources, categories and users.

## Features

- Login, registration, automatic token refresh, protected and admin-only routes
- Dashboard with a sidebar (a drawer on phones) and breadcrumbs
- CRUD pages for resources, categories, bookings and users, with a confirm dialog on delete
- Forms with React Hook Form and Zod
- Search, filters, sorting and pagination, kept in the URL
- Skeletons, error messages with retry, toasts, light and dark theme

## Technologies

React 19, TypeScript, Vite, Tailwind CSS 4, React Router 8, Axios, TanStack Query, Zustand, React Hook Form, Zod 4, React Hot Toast.

## Setup

Requires Node.js 24 and the backend on `http://localhost:3000` ([backend setup](../README.md#setup)).

```bash
cd client
npm ci
npm run dev    # http://localhost:5173 (the port the API allows in CORS_ORIGIN)
```

`npm run build`, `npm run lint` and `npm run format` work as usual.

`VITE_API_URL` (in `.env.development` and `.env.production`) is the server address without `/api`. `VITE_*` values are public: no secrets there.

### Test accounts

`npm run db:seed` in the project root fills a local database with demo data. All accounts use the password `password123`:

- `admin@example.com` (admin)
- `user@example.com`, `user2@example.com` (user)

A remote database is seeded only with your own password (at least 12 characters), which all three accounts get, and existing ones are reset to:

```bash
DATABASE_URL='<connection string>' SEED_PASSWORD='<strong password>' npm run db:seed
```

Without the seed: register, run `npm run make-admin -- <email>` in the project root, log in again.

## API endpoints used

| Endpoint                                                 | Used for                              |
| -------------------------------------------------------- | ------------------------------------- |
| `POST /auth/login`, `/auth/register`                     | login, registration                   |
| `POST /auth/refresh`, `/auth/logout`                     | new tokens after a 401, logout        |
| `GET /resources?q&categoryId&sort&order&page&limit`      | home page, resource grid, selects     |
| `GET /categories?q&sort&order&page&limit`                | category list, filter, checkboxes     |
| `GET /bookings?resourceId&from&to&sort&order&page&limit` | bookings table (own; all for admins)  |
| `GET /users?q&role&sort&order&page&limit`                | users table (admin)                   |
| `POST /<entity>`, `GET`, `PATCH`, `DELETE /<entity>/:id` | create, detail, edit and delete pages |

Full reference: Swagger UI at `http://localhost:3000/docs`.

## Structure

```
src/
├── components/   # common/ (UI), data/ (Grid, List, Table), layout/, ProtectedRoute.tsx
├── constants/    # app name, navigation, role labels
├── hooks/        # useListParams, useDebounce, useTheme
├── pages/        # one component per route, loaded lazily
├── schemas/      # Zod schemas of forms and list parameters
├── services/     # Axios instance, query client, API requests
├── stores/       # Zustand session store
├── types/        # API types
└── utils/        # date formatting, error messages
```

## State

- **Session:** Zustand store with `persist` (`stores/authStore.ts`), shared between tabs.
- **Server data:** only in TanStack Query. A change invalidates the entity's queries; logout clears the cache.
- **Token refresh:** a 401 refreshes the tokens once and retries; parallel requests and tabs share one refresh. If it fails, the session ends.

## Components

### Common (`components/common`)

| Component        | Props                                                                                                             | Notes                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `Button`         | `variant?` (`primary` \| `secondary` \| `danger`), `size?` (`sm` \| `md` \| `lg`), `isLoading?`, `<button>` props | `isLoading` disables it                            |
| `buttonClass`    | `{ variant?, size? }`                                                                                             | button classes for links                           |
| `Input`          | `<input>` props                                                                                                   | works with `register()`                            |
| `FormField`      | `label`, `error?`, `<input>` props                                                                                | label, input and error                             |
| `SelectField`    | `label`, `error?`, `<select>` props, options as children                                                          |                                                    |
| `SearchInput`    | `value`, `onChange(value)`                                                                                        | debounced 300 ms, max 100 characters               |
| `Card`           | `title?`, `className?`, children                                                                                  |                                                    |
| `Badge`          | `variant?` (`neutral` \| `primary` \| `success` \| `warning` \| `danger`), children                               |                                                    |
| `Breadcrumbs`    | `items: { label, to? }[]`                                                                                         | last item is the current page                      |
| `Pagination`     | `page`, `totalPages`, `onChange(page)`                                                                            | hidden with one page                               |
| `ConfirmDialog`  | `open`, `title`, `message`, `confirmLabel?` (`Видалити`), `onConfirm`, `onClose`                                  | native `<dialog>`; confirm works once until closed |
| `Skeleton`       | `className?`                                                                                                      | size from `className`                              |
| `ListSkeleton`   | `rows?` (5)                                                                                                       | for lists and tables                               |
| `DetailSkeleton` | none                                                                                                              | for detail pages                                   |
| `Loading`        | none                                                                                                              | spinner                                            |
| `ErrorMessage`   | `message`, `onRetry?`                                                                                             | `onRetry` adds a retry button                      |
| `QueryError`     | `error`, `onRetry`, `back?: { to, label }`                                                                        | retry only for network and server errors           |
| `ErrorBoundary`  | children                                                                                                          | catches rendering errors                           |

```tsx
<Button type="submit" isLoading={isSubmitting}>Зберегти</Button>
<Link to="/resources/new" className={buttonClass()}>Додати</Link>
<FormField label="Email" error={errors.email?.message} {...register('email')} />
<SelectField label="Роль" {...register('role')}><option value="user">Користувач</option></SelectField>
<SearchInput value={params.q ?? ''} onChange={(q) => setParams({ q })} />
<Card title="Переговорна"><Badge variant="success">Вільна</Badge></Card>
<Breadcrumbs items={[{ label: 'Панель', to: '/dashboard' }, { label: 'Ресурси' }]} />
<Pagination page={params.page} totalPages={data.meta.totalPages} onChange={(page) => setParams({ page })} />
<ConfirmDialog open={open} title="Видалити?" message="Запис буде видалено." onConfirm={remove} onClose={close} />
<QueryError error={error} onRetry={refetch} back={{ to: '/resources', label: 'До списку' }} />
<ListSkeleton rows={3} />
```

### Data (`components/data`)

Generic over the item type `T`; show `empty` when there are no items.

| Component | Props                                               | Layout                             |
| --------- | --------------------------------------------------- | ---------------------------------- |
| `Grid`    | `items`, `keyOf(item)`, `renderItem(item)`, `empty` | 1–3 columns of cards               |
| `List`    | same as `Grid`                                      | one row per item                   |
| `Table`   | `columns`, `items`, `keyOf(item)`, `empty`          | scrolls sideways on narrow screens |

A `Table` column is `{ header, cell(item), wrap? }`; `header` must be unique, `wrap` lets long text wrap.

```tsx
<Grid items={resources} keyOf={(r) => r.id} empty="Нічого не знайдено." renderItem={(r) => <Card title={r.name} />} />
<Table
  columns={[{ header: 'Ім’я', wrap: true, cell: (u) => u.name }]}
  items={users}
  keyOf={(u) => u.id}
  empty="Нічого не знайдено."
/>
```

### Layout and routing

`Layout` (header, page, footer), `Header`, `Footer`, `DashboardLayout` (sidebar and page) and `Sidebar` take no props. `ProtectedRoute` takes `role?: 'user' | 'admin'`: a guest goes to `/login`, a wrong role to `/dashboard`. The API still checks every request.

```tsx
<Route element={<ProtectedRoute />}>
  <Route element={<DashboardLayout />}>
    <Route path="bookings" element={<BookingsPage />} />
    <Route element={<ProtectedRoute role="admin" />}>
      <Route path="users" element={<UsersPage />} />
    </Route>
  </Route>
</Route>
```

## Hooks

| Hook                              | Returns                  | What it does                                                             |
| --------------------------------- | ------------------------ | ------------------------------------------------------------------------ |
| `useListParams(schema)`           | `[params, setParams]`    | list state in the URL, checked by a Zod schema; new filters go to page 1 |
| `useDebounce(value, delay = 300)` | the delayed value        |                                                                          |
| `useTheme()`                      | `{ theme, toggleTheme }` | light or dark theme                                                      |

## Screenshots

See [reports/screenshots/lab5](../reports/screenshots/lab5).
