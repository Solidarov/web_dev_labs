const variantClasses = {
  primary: 'bg-primary-600 hover:bg-primary-700 text-white',
  secondary:
    'bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-100',
  danger: 'bg-red-600 hover:bg-red-700 text-white',
};

const sizeClasses = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2',
  lg: 'px-6 py-3 text-lg',
};

export interface ButtonStyle {
  variant?: keyof typeof variantClasses;
  size?: keyof typeof sizeClasses;
}

// Shared by Button and by links that look like buttons ("Додати", "Редагувати")
export function buttonClass({ variant = 'primary', size = 'md' }: ButtonStyle = {}) {
  return `inline-block cursor-pointer rounded font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]}`;
}
