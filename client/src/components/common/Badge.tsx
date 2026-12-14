import type { ReactNode } from 'react';

interface BadgeProps {
  variant?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  className?: string;
  children: ReactNode;
}

const variantClasses = {
  neutral: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
  primary: 'bg-primary-100 text-primary-900 dark:bg-primary-900 dark:text-primary-100',
  success: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100',
  warning: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100',
  danger: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100',
};

export default function Badge({ variant = 'neutral', className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-sm font-medium wrap-anywhere ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
