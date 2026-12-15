import { z } from 'zod';
import { listSchema } from '@/schemas/list.schema';

export const name = z
  .string()
  .trim()
  .min(1, { error: 'Введіть назву' })
  .max(100, { error: 'Не більше 100 символів' });

export const categorySchema = z.object({ name });

export const categoryListSchema = listSchema.extend({
  sort: z.enum(['name']).catch('name'),
});

export type CategoryValues = z.infer<typeof categorySchema>;
