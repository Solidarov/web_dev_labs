import { z } from 'zod';

export const email = z.email({ error: 'Введіть коректний email' });

export const personName = z
  .string()
  .trim()
  .min(1, { error: 'Введіть ім’я' })
  .max(100, { error: 'Не більше 100 символів' });

export const newPassword = z.string().min(8, { error: 'Пароль має містити щонайменше 8 символів' });

// The API only requires a password on login; the length rule applies to new passwords
export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: 'Введіть пароль' }),
});

export const registerSchema = z
  .object({
    name: personName,
    email,
    password: newPassword,
    confirmPassword: z.string(),
  })
  // Compares two fields, so it runs on the whole object and reports under the second one
  .refine((values) => values.password === values.confirmPassword, {
    error: 'Паролі не збігаються',
    path: ['confirmPassword'],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
