import type { ComponentProps } from 'react';

// In React 19 ref is a regular prop, so it reaches <input> together with the others
export default function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={`w-full rounded border border-gray-500 px-3 py-2 focus:outline-2 focus:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-800 ${className}`}
      {...props}
    />
  );
}
