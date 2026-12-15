import { z } from 'zod';
import { name } from '@/schemas/category.schema';
import { listSchema } from '@/schemas/list.schema';

export const resourceSchema = z.object({
  name,
  // An empty description is saved as '', so the detail page simply shows nothing
  description: z.string().trim().max(1000, { error: 'Не більше 1000 символів' }),
  categoryIds: z.array(z.string()),
});

export const resourceListSchema = listSchema.extend({
  sort: z.enum(['name']).catch('name'),
  categoryId: z.uuid().optional().catch(undefined),
});

export type ResourceValues = z.infer<typeof resourceSchema>;
