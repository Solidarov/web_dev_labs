const { z } = require('zod');
const prisma = require('../utils/prisma');

const SYNC_PAGE = 100;

// Stores the event first, so clients that miss the emit can replay it by seq via events:sync
const publish = async (io, rooms, name, data) => {
  const { seq } = await prisma.event.create({ data: { rooms, name, payload: data } });
  io.to(rooms).emit(name, { seq, data });
};

// Who receives `${model}:${action}`; models not listed are not broadcast
const audience = {
  resource: () => ['all'],
  category: () => ['all'],
  booking: (b) => [`resource:${b.resourceId}`, `user:${b.userId}`, 'admins'],
  user: () => ['admins'],
};

const onEntityChanged =
  (io) =>
  ({ model, action, data }) => {
    if (!audience[model]) return;
    publish(io, audience[model](data), `${model}:${action}`, data).catch(console.error);
  };

const onNotification = (io) => (n) =>
  publish(io, [`user:${n.userId}`], 'notification', n).catch(console.error);

// Replays events with seq > since for the rooms the socket is in now
const sync = (socket) => async (since, ack) => {
  const parsed = z.number().int().min(0).safeParse(since);
  if (!parsed.success) return ack?.({ error: 'Invalid since' });
  try {
    const events = await prisma.event.findMany({
      where: { seq: { gt: parsed.data }, rooms: { hasSome: [...socket.rooms] } },
      orderBy: { seq: 'asc' },
      take: SYNC_PAGE + 1,
    });
    ack?.({
      events: events
        .slice(0, SYNC_PAGE)
        .map(({ seq, name, payload }) => ({ seq, name, data: payload })),
      hasMore: events.length > SYNC_PAGE,
    });
  } catch (err) {
    console.error(err);
    ack?.({ error: 'Internal error' });
  }
};

module.exports = { publish, onEntityChanged, onNotification, sync };
