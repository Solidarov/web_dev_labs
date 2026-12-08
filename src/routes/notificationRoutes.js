const crudRouter = require('../utils/crudRouter');
const controller = require('../controllers/notificationController');
const { createNotification, updateNotification } = require('../models/notification');
const { authenticate } = require('../utils/auth');

module.exports = crudRouter(controller, createNotification, updateNotification, {
  read: [authenticate],
  write: [authenticate],
});
