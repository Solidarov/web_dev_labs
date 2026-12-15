const { z } = require('zod');

const base = z.object({
  email: z.email(),
  name: z.string().min(1),
  role: z.enum(['user', 'admin']).optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

// The password is set only on create; users change it later through /auth/password
exports.createUser = base.extend({ password: z.string().min(8), bio: z.string().optional() }).meta({
  example: {
    email: 'anna@example.com',
    name: 'Anna Koval',
    password: 'password123',
    role: 'user',
    metadata: { department: 'IT' },
    bio: 'Backend developer',
  },
});
exports.updateUser = base.partial().meta({ example: { name: 'Anna Shevchenko', role: 'admin' } });
