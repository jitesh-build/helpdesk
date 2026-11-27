const eventBus = require('./eventBus');
const { EVENTS } = require('../constants');
const activityLogHandler = require('./handlers/activityLogHandler');
const notificationHandler = require('./handlers/notificationHandler');

let registered = false;

/** Wire event -> action mappings. Safe to call more than once. */
function registerEventHandlers() {
  if (registered) return;
  registered = true;

  // Every event is recorded in the activity log.
  eventBus.subscribe('*', activityLogHandler, 'activityLog');

  // These events also notify the relevant people.
  [
    EVENTS.TICKET_CREATED,
    EVENTS.TICKET_UPDATED,
    EVENTS.STATUS_CHANGED,
    EVENTS.COMMENT_ADDED,
    EVENTS.TICKET_RESOLVED,
    EVENTS.TICKET_DELETED,
  ].forEach((type) => eventBus.subscribe(type, notificationHandler, 'notification'));
}

module.exports = { registerEventHandlers };
