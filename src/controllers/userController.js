const { z } = require('zod');
const prisma = require('../utils/prisma');
const crud = require('../utils/crud');
const eventBus = require('../utils/eventBus');
const { hashPassword } = require('../utils/auth');

const controller = crud(
  'user',
  { profile: true },
  {
    search: ['name', 'email'],
    sort: ['createdAt', 'name', 'email'],
    filters: { role: (role) => ({ role: z.string().parse(role) }) },
  },
);

// The password is stored hashed and never returned (Prisma omits it globally)
controller.create = async (req, res, next) => {
  try {
    const { bio, password, ...data } = req.body;
    data.password = await hashPassword(password);
    if (bio !== undefined) data.profile = { create: { bio } };
    const user = await prisma.user.create({ data, include: { profile: true } });
    eventBus.emit('entityChanged', {
      model: 'user',
      action: 'created',
      data: user,
      by: req.user.id,
    });
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
};

module.exports = controller;
