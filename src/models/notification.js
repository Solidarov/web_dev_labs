const { z } = require('zod');

exports.types = ['booking', 'security', 'system'];
exports.priorities = ['low', 'normal', 'high'];

// Admin batch send: exactly one of userIds or role selects the recipients
exports.createNotification = z
  .object({
    message: z.string().min(1),
    type: z.enum(exports.types).optional(),
    priority: z.enum(exports.priorities).optional(),
    userIds: z.array(z.uuid()).min(1).max(1000).optional(),
    role: z.string().min(1).optional(),
  })
  .refine((b) => (b.userIds === undefined) !== (b.role === undefined), {
    message: 'Provide exactly one of userIds or role',
    path: ['userIds'],
  })
  .meta({
    example: {
      message: 'Room 101 is closed on Friday',
      type: 'system',
      priority: 'high',
      role: 'user',
    },
  });

exports.updateNotification = z.object({ read: z.boolean() }).meta({ example: { read: true } });
