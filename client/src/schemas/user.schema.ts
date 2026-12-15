import { z } from 'zod';
import { email, newPassword, personName } from '@/schemas/auth.schema';
import { listSchema } from '@/schemas/list.schema';

const role = z.enum(['user', 'admin']);

// One schema for both forms, so both have the same types. The password and bio fields are shown
// only on create (the API sets bio only on create; users change their password themselves);
// when editing they stay empty, and an empty password passes there
export const userSchema = (isNew: boolean) =>
  z
    .object({
      name: personName,
      email,
      role,
      password: isNew ? newPassword : z.string(),
      confirmPassword: z.string(),
      // An empty textarea gives '': turned into undefined first, so no empty bio is sent
      bio: z.preprocess(
        (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
        z.string().trim().max(1000, { error: 'Не більше 1000 символів' }).optional(),
      ),
    })
    .refine((values) => values.password === values.confirmPassword, {
      error: 'Паролі не збігаються',
      path: ['confirmPassword'],
    });

export type UserInput = z.input<ReturnType<typeof userSchema>>;
export type UserOutput = z.output<ReturnType<typeof userSchema>>;

export const userListSchema = listSchema.extend({
  sort: z.enum(['createdAt', 'name', 'email']).catch('createdAt'),
  role: role.optional().catch(undefined),
});
