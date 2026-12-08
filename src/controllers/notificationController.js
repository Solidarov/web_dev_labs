const { z } = require('zod');
const crud = require('../utils/crud');
const { enqueue } = require('../utils/queue');
const { types, priorities } = require('../models/notification');

// Everyone, admins included, sees and changes only their own notifications
const controller = crud('notification', undefined, {
  scope: (req) => ({ userId: req.user.id }),
  sort: ['createdAt'],
  filters: {
    read: (v) => ({ read: z.enum(['true', 'false']).parse(v) === 'true' }),
    type: (v) => ({ type: z.enum(types).parse(v) }),
    priority: (v) => ({ priority: z.enum(priorities).parse(v) }),
  },
});

// POST is the admin batch send, processed by the job queue
controller.create = async (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  try {
    const job = await enqueue('batchNotify', req.body);
    res.status(202).json({ message: 'Queued', jobId: job.id });
  } catch (err) {
    next(err);
  }
};

module.exports = controller;
