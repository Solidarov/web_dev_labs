import { Link } from 'react-router';

interface BreadcrumbsProps {
  // The last item is the current page and gets no link
  items: { label: string; to?: string }[];
}

export default function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="Навігаційний ланцюжок" className="mb-4 text-sm">
      <ol className="flex flex-wrap gap-x-2 gap-y-1 text-gray-600 dark:text-gray-400">
        {items.map(({ label, to }, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={i} className="flex min-w-0 gap-2 wrap-anywhere">
              {i > 0 && <span aria-hidden="true">/</span>}
              {to && !isLast ? (
                <Link
                  to={to}
                  className="hover:text-primary-600 hover:underline dark:hover:text-primary-400"
                >
                  {label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="text-gray-900 dark:text-gray-100"
                >
                  {label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
