import { useSearchParams } from 'react-router';
import type { z } from 'zod';

type Changes<S extends z.ZodObject> = Partial<
  Record<keyof z.output<S>, string | number | undefined>
>;

// Page, search, sort and filters live in the URL, so reload and the back button keep them.
// The schema is the whitelist: unknown keys are dropped, wrong values fall back to defaults
export function useListParams<S extends z.ZodObject>(schema: S) {
  const [searchParams, setSearchParams] = useSearchParams();
  const params: z.output<S> = schema.parse(Object.fromEntries(searchParams));

  // A new search, sort or filter starts again from page 1. `replace` keeps typing and
  // page fixes out of the history, so the back button leaves the list instead
  const setParams = (changes: Changes<S>) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!('page' in changes)) next.delete('page');
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined || value === '') next.delete(key);
          else next.set(key, String(value));
        }
        return next;
      },
      { replace: true },
    );

  return [params, setParams] as const;
}
