import type { ReactNode } from 'react';

export interface Column<T> {
  header: string;
  cell: (item: T) => ReactNode;
  // Text typed by users (names, emails) wraps; the other cells stay on one line
  wrap?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  items: T[];
  keyOf: (item: T) => string;
  empty: ReactNode;
}

// Rows and columns; on a narrow screen the table scrolls inside its box, not the whole page
export default function Table<T>({ columns, items, keyOf, empty }: TableProps<T>) {
  if (items.length === 0) return <div className="py-8 text-center">{empty}</div>;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-300 dark:border-gray-700">
      <table className="w-full text-left">
        <thead className="bg-gray-100 dark:bg-gray-800">
          <tr>
            {columns.map((column) => (
              <th key={column.header} scope="col" className="px-4 py-2 font-semibold">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-300 dark:divide-gray-700">
          {items.map((item) => (
            <tr key={keyOf(item)}>
              {columns.map((column) => (
                <td key={column.header} className="px-4 py-3 whitespace-nowrap">
                  {column.wrap ? (
                    <div className="max-w-xs min-w-40 whitespace-normal wrap-anywhere">
                      {column.cell(item)}
                    </div>
                  ) : (
                    column.cell(item)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
