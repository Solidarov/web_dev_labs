const { z } = require('zod');
const prisma = require('../utils/prisma');

const SYNC_PAGE = 100;

// Clients may send a non-function as the last argument; calling it would crash the server
const reply = (ack) => (typeof ack === 'function' ? ack : () => {});

// Stores the event first, so clients that miss the emit can replay it by seq via events:sync
const publish = async (io, rooms, name, data, except = []) => {
  const { seq } = await prisma.event.create({ data: { rooms, name, payload: data } });
  io.to(rooms).except(except).emit(name, { seq, data });
};

// Who receives `${model}:${action}`: a list of [rooms, payload, except]; unlisted models are not broadcast
const audience = {
  resource: (r) => [[['all'], r]],
  category: (c) => [[['all'], c]],
  booking: (b) => {
    const owners = [`user:${b.userId}`, 'admins'];
    const { id, resourceId, startTime, endTime } = b;
    // Anyone may watch a resource room, so it only learns that the slot changed, not who booked it
    return [
      [owners, b],
      [[`resource:${resourceId}`], { id, resourceId, startTime, endTime }, owners],
    ];
  },
  user: (u) => [[['admins'], u]],
};

const onEntityChanged =
  (io) =>
  ({ model, action, data }) =>
    audience[model]?.(data).forEach(([rooms, payload, except]) =>
      publish(io, rooms, `${model}:${action}`, payload, except).catch(console.error),
    );

const onNotification = (io) => (n) =>
  publish(io, [`user:${n.userId}`], 'notification', n).catch(console.error);

// Replays events with seq > since for the rooms the socket is in now
const sync = (socket) => async (since, ack) => {
  ack = reply(ack);
  const parsed = z.number().int().min(0).safeParse(since);
  if (!parsed.success) return ack({ error: 'Invalid since' });
  try {
    const events = await prisma.event.findMany({
      where: { seq: { gt: parsed.data }, rooms: { hasSome: [...socket.rooms] } },
      orderBy: { seq: 'asc' },
      take: SYNC_PAGE + 1,
    });
    ack({
      events: events
        .slice(0, SYNC_PAGE)
        .map(({ seq, name, payload }) => ({ seq, name, data: payload })),
      hasMore: events.length > SYNC_PAGE,
    });
  } catch (err) {
    console.error(err);
    ack({ error: 'Internal error' });
  }
};

module.exports = { reply, publish, onEntityChanged, onNotification, sync };
