import type { ReactNode } from 'react';

interface GridProps<T> {
  items: T[];
  renderItem: (item: T) => ReactNode;
  keyOf: (item: T) => string;
  empty: string;
}

// Cards in 1–3 columns, depending on the screen width
export default function Grid<T>({ items, renderItem, keyOf, empty }: GridProps<T>) {
  if (items.length === 0) return <p className="py-8 text-center">{empty}</p>;

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={keyOf(item)}>{renderItem(item)}</li>
      ))}
    </ul>
  );
}
