// Presence is derived from the adapter (fetchSockets), so it stays correct across server instances.
// Events are ephemeral and not stored in the Event table.
const { reply } = require('./events');

const userSockets = (io, userId) => io.in(`user:${userId}`).fetchSockets();

// First socket of a user came online / last one went away (it has already left its rooms)
const announce = (io, userId, online) => async () => {
  try {
    const count = (await userSockets(io, userId)).length;
    if (count === (online ? 1 : 0)) io.to('all').emit('presence', { userId, online });
  } catch (err) {
    console.error(err);
  }
};

const list = (io) => async (ack) => {
  ack = reply(ack);
  try {
    const sockets = await io.fetchSockets();
    ack({ users: [...new Set(sockets.map((s) => s.data.userId))] });
  } catch (err) {
    console.error(err);
    ack({ error: 'Internal error' });
  }
};

const trackPresence = (io, socket) => {
  const { id } = socket.user;
  socket.data.userId = id; // socket.data is shared with other instances via fetchSockets
  announce(io, id, true)();
  socket.on('disconnect', announce(io, id, false));
  socket.on('presence:list', list(io));
};

module.exports = { trackPresence };
