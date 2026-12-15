import { useId, type ComponentProps } from 'react';

interface SelectFieldProps extends ComponentProps<'select'> {
  label: string;
}

// Labelled <select>; the options come as children
export default function SelectField({ label, id, className = '', ...props }: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={className}>
      <label htmlFor={selectId} className="mb-1 block font-medium">
        {label}
      </label>
      <select
        id={selectId}
        className="w-full rounded border border-gray-500 px-3 py-2 leading-6 focus:outline-2 focus:outline-primary-500 dark:bg-gray-800"
        {...props}
      />
    </div>
  );
}
