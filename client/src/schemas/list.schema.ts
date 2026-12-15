import { z } from 'zod';

// List state read from the URL. `.catch` replaces a wrong value (`?page=abc`, `?order=up`)
// with the default, so a hand-edited URL never reaches the API as a 400
export const listSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  q: z.string().max(100).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).catch('asc'),
});
