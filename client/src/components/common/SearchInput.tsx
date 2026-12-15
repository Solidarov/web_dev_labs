import { useEffect, useId, useState } from 'react';
import Input from '@/components/common/Input';
import { useDebounce } from '@/hooks/useDebounce';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
}

// Reports the text 300 ms after the user stops typing: one request instead of one per key
export default function SearchInput({ value, onChange }: SearchInputProps) {
  const id = useId();
  const [text, setText] = useState(value);
  const debounced = useDebounce(text);

  // A link changed the search in the URL (e.g. the sidebar link without `?q`): show it
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => {
    // `debounced !== text` means the user is still typing, or the text was just replaced
    if (debounced === text && debounced.trim() !== value) onChange(debounced.trim());
  }, [debounced, text, value, onChange]);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        Пошук
      </label>
      <Input
        id={id}
        type="search"
        // The API rejects longer searches
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </div>
  );
}
