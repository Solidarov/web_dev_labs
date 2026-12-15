import type { ComponentProps } from 'react';
import { buttonClass, type ButtonStyle } from '@/components/common/buttonClass';

interface ButtonProps extends ComponentProps<'button'>, ButtonStyle {
  isLoading?: boolean;
}

// The HTML default type is "submit"; "button" keeps a forgotten type from submitting a form
export default function Button({
  variant,
  size,
  isLoading = false,
  type = 'button',
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${buttonClass({ variant, size })} ${className}`}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading ? 'Завантаження...' : children}
    </button>
  );
}
