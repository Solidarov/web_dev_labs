import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Description,
  Field,
  Label,
} from '@headlessui/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState, type Ref } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { getResource, getResources } from '@/services/resourceService';
import { getErrorMessage } from '@/utils/errors';

type Option = { id: string; name: string } | null;

interface ResourcePickerProps {
  label: string;
  // The chosen resource's id, '' for none
  value: string;
  onChange: (id: string) => void;
  // A resource whose name the caller already has (the booking being edited)
  initial?: { id: string; name: string };
  // Adds a first option that clears the choice, e.g. "Усі ресурси" in a filter
  clearLabel?: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

const optionClass =
  'cursor-pointer px-3 py-2 wrap-anywhere data-focus:bg-primary-100 data-selected:font-semibold dark:data-focus:bg-gray-700';

// A searchable list of resources: the server finds them by name, 10 at a time, so any resource
// can be picked however many there are
export default function ResourcePicker({
  label,
  value,
  onChange,
  initial,
  clearLabel,
  error,
  ref,
}: ResourcePickerProps) {
  const [text, setText] = useState('');
  const q = useDebounce(text.trim());
  // The option picked last: its name is known without a request
  const [picked, setPicked] = useState<Option>(null);
  const knownName = [picked, initial].find((option) => option?.id === value)?.name;
  // Only for an id that came without a name (`?resourceId=` in a link)
  const selected = useQuery({
    queryKey: ['resources', value],
    queryFn: ({ signal }) => getResource(value, signal),
    enabled: value !== '' && knownName === undefined,
  });

  return (
    <Field>
      <Label className="mb-1 block font-medium">{label}</Label>
      <Combobox
        value={value ? { id: value, name: knownName ?? selected.data?.name ?? '' } : null}
        by="id"
        onChange={(option: Option) => {
          setPicked(option);
          onChange(option?.id ?? '');
        }}
        onClose={() => setText('')}
        immediate
      >
        <div className="relative">
          <ComboboxInput
            ref={ref}
            aria-invalid={error ? true : undefined}
            placeholder="Почніть вводити назву"
            maxLength={100}
            displayValue={(option: Option) => option?.name ?? ''}
            onChange={(event) => setText(event.target.value)}
            className="w-full rounded border border-gray-500 py-2 pr-9 pl-3 focus:outline-2 focus:outline-primary-500 dark:bg-gray-800"
          />
          <ComboboxButton
            aria-label="Показати ресурси"
            className="absolute inset-y-0 right-0 cursor-pointer px-3"
          >
            <span aria-hidden="true">▾</span>
          </ComboboxButton>
        </div>
        <ComboboxOptions
          anchor="bottom start"
          transition
          className="z-20 max-h-72 w-(--input-width) rounded border border-gray-300 bg-white py-1 shadow-lg [--anchor-gap:4px] data-closed:opacity-0 motion-safe:transition-opacity dark:border-gray-700 dark:bg-gray-800"
        >
          {/* Mounted only while open, so a closed picker sends no search requests */}
          <Results q={q} clearLabel={clearLabel} />
        </ComboboxOptions>
      </Combobox>
      {/* Field ties it to the input as its description */}
      {error && (
        <Description as="p" className="mt-1 text-sm text-red-700 dark:text-red-400">
          {error}
        </Description>
      )}
    </Field>
  );
}

function Results({ q, clearLabel }: { q: string; clearLabel?: string }) {
  const query = { q: q || undefined, limit: 10, sort: 'name' };
  // The previous results stay while the next search loads, instead of a flash of "loading"
  const { data, isError, error } = useQuery({
    queryKey: ['resources', query],
    queryFn: ({ signal }) => getResources(query, signal),
    placeholderData: keepPreviousData,
  });
  const status = (text: string) => (
    <p className="px-3 py-2 text-gray-600 dark:text-gray-400">{text}</p>
  );

  return (
    <>
      {clearLabel && (
        <ComboboxOption value={null} className={optionClass}>
          {clearLabel}
        </ComboboxOption>
      )}
      {isError
        ? status(`Не вдалося завантажити ресурси: ${getErrorMessage(error)}`)
        : !data
          ? status('Завантаження...')
          : data.data.length === 0
            ? status('Нічого не знайдено')
            : data.data.map(({ id, name }) => (
                <ComboboxOption key={id} value={{ id, name }} className={optionClass}>
                  {name}
                </ComboboxOption>
              ))}
    </>
  );
}
