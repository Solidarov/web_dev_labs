import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  className?: string;
  children: ReactNode;
}

export default function Card({ title, className = '', children }: CardProps) {
  return (
    <div
      className={`rounded-lg border border-gray-300 p-4 wrap-anywhere dark:border-gray-700 dark:bg-gray-900 ${className}`}
    >
      {title && <h3 className="mb-2 text-lg font-semibold">{title}</h3>}
      {children}
    </div>
  );
}
