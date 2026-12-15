import { z } from 'zod';
import { name } from '@/schemas/category.schema';
import { listSchema } from '@/schemas/list.schema';

export const resourceSchema = z.object({
  name,
  // HTML from the editor; an empty one is saved as '', so the detail page simply shows nothing.
  // The API's limit counts the markup too
  description: z
    .string()
    .trim()
    .max(5000, { error: 'Опис задовгий: не більше 5000 символів разом із форматуванням' }),
  categoryIds: z.array(z.string()),
});

export const resourceListSchema = listSchema.extend({
  sort: z.enum(['name']).catch('name'),
  categoryId: z.uuid().optional().catch(undefined),
});

export type ResourceValues = z.infer<typeof resourceSchema>;
