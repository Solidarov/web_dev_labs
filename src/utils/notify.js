const prisma = require('./prisma');
const eventBus = require('./eventBus');
const { handlers } = require('./queue');

// One insert for all recipients; the socket layer delivers each row to user:<id>
const notify = async (userIds, { message, type, priority }) => {
  const rows = await prisma.notification.createManyAndReturn({
    data: [userIds].flat().map((userId) => ({ userId, message, type, priority })),
  });
  rows.forEach((n) => eventBus.emit('notification', n));
  return rows;
};

// Triggers must never break the request that caused them
const notifySafe = (userId, content) =>
  notify(userId, content).catch((err) => console.error('Notification failed:', err.message));

const changedByAdmin = {
  updated: 'Your booking was changed by an administrator',
  deleted: 'Your booking was cancelled by an administrator',
};

eventBus.on('entityChanged', ({ model, action, data, by }) => {
  if (model !== 'booking') return;
  if (action === 'created')
    return notifySafe(data.userId, { message: 'Booking confirmed', type: 'booking' });
  if (by !== data.userId)
    notifySafe(data.userId, { message: changedByAdmin[action], type: 'booking', priority: 'high' });
});

eventBus.on('passwordChanged', (userId) =>
  notifySafe(userId, { message: 'Your password was changed', type: 'security', priority: 'high' }),
);

// Batch send: recipients are the given ids that exist, or every user with the role
handlers.batchNotify = async ({ userIds, role, ...content }) => {
  const users = await prisma.user.findMany({
    where: userIds ? { id: { in: userIds } } : { role },
    select: { id: true },
  });
  const rows = users.length
    ? await notify(
        users.map((u) => u.id),
        content,
      )
    : [];
  return { sent: rows.length };
};

module.exports = { notify };
