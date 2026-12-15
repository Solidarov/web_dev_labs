import { CloseButton, Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useId } from 'react';
import { DayPicker } from 'react-day-picker';
import { uk } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import { buttonClass } from '@/components/common/buttonClass';
import { fromDay, toDay } from '@/utils/format';

interface DateRangeFilterProps {
  // Days as 'YYYY-MM-DD'; none means no limit on that side
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
}

const show = (day: string) => fromDay(day).toLocaleDateString('uk-UA', { dateStyle: 'medium' });

// A calendar in a popover for the "from"–"to" days of a filter. A single picked day is a range
// of that one day; "Скинути" removes both limits
export default function DateRangeFilter({ from, to, onChange }: DateRangeFilterProps) {
  const labelId = useId();
  const textId = useId();
  const text =
    from && to
      ? from === to
        ? show(from)
        : `${show(from)} – ${show(to)}`
      : from
        ? `з ${show(from)}`
        : to
          ? `до ${show(to)}`
          : 'Усі дати';

  return (
    <Popover>
      <p id={labelId} className="mb-1 font-medium">
        Період
      </p>
      <PopoverButton
        aria-labelledby={`${labelId} ${textId}`}
        className="flex w-full cursor-pointer items-center justify-between rounded border border-gray-500 px-3 py-2 text-left focus:outline-2 focus:outline-primary-500 dark:bg-gray-800"
      >
        <span id={textId}>{text}</span>
        <span aria-hidden="true">▾</span>
      </PopoverButton>
      <PopoverPanel
        anchor="bottom start"
        transition
        className="z-20 rounded border border-gray-300 bg-white p-3 shadow-lg [--anchor-gap:4px] data-closed:opacity-0 motion-safe:transition-opacity dark:border-gray-700 dark:bg-gray-800"
      >
        <DayPicker
          mode="range"
          locale={uk}
          weekStartsOn={1}
          autoFocus
          selected={{ from: from ? fromDay(from) : undefined, to: to ? fromDay(to) : undefined }}
          defaultMonth={from ? fromDay(from) : undefined}
          // The first click gives a one-day range; clicking that day again clears it
          onSelect={(range) => {
            const start = range?.from && toDay(range.from);
            onChange(start, range?.to ? toDay(range.to) : start);
          }}
          className="[--rdp-accent-background-color:var(--color-primary-100)]! [--rdp-accent-color:var(--color-primary-600)]! dark:[--rdp-accent-background-color:var(--color-primary-900)]!"
        />
        <CloseButton
          onClick={() => onChange(undefined, undefined)}
          className={`${buttonClass({ variant: 'secondary', size: 'sm' })} mt-2`}
        >
          Скинути
        </CloseButton>
      </PopoverPanel>
    </Popover>
  );
}
