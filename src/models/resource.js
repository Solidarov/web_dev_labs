const { z } = require('zod');

const ids = z.array(z.object({ id: z.uuid() }));
const connect = z.object({ connect: ids });
// `set` replaces all categories of a resource, so an edit form can also remove them
const set = z.object({ set: ids });

const base = z.object({
  name: z.string().min(1),
  description: z.string().max(5000).optional(),
  categories: connect.optional(),
});

exports.createResource = base.meta({
  example: {
    name: 'Room 101',
    description: 'Meeting room for 8 people with a projector',
    categories: { connect: [{ id: 'b2e8d6f4-1c3a-4f5e-8d7b-9a0c1e2f3d4b' }] },
  },
});
exports.updateResource = base
  .extend({ categories: z.union([connect, set]).optional() })
  .partial()
  .meta({
    example: {
      description: 'Projector replaced',
      categories: { set: [{ id: 'b2e8d6f4-1c3a-4f5e-8d7b-9a0c1e2f3d4b' }] },
    },
  });
