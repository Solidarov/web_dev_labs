import { useId, type ComponentProps } from 'react';
import Input from '@/components/common/Input';

interface FormFieldProps extends ComponentProps<'input'> {
  label: string;
  error?: string;
}

// Label, input and error message tied together, so screen readers read the error with the field
export default function FormField({ label, error, id, ...props }: FormFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block font-medium">
        {label}
      </label>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
