import type { ReactNode } from 'react';

interface ListProps<T> {
  items: T[];
  renderItem: (item: T) => ReactNode;
  keyOf: (item: T) => string;
  empty: string;
}

// One row per item, separated by lines
export default function List<T>({ items, renderItem, keyOf, empty }: ListProps<T>) {
  if (items.length === 0) return <p className="py-8 text-center">{empty}</p>;

  return (
    <ul className="divide-y divide-gray-300 rounded-lg border border-gray-300 dark:divide-gray-700 dark:border-gray-700">
      {items.map((item) => (
        <li key={keyOf(item)} className="p-4">
          {renderItem(item)}
        </li>
      ))}
    </ul>
  );
}
