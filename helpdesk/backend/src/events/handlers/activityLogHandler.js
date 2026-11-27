const ActivityLog = require('../../models/ActivityLog');
const { EVENTS } = require('../../constants');

function describe({ type, payload }) {
  const who = payload.actor.name;
  const data = payload.data || {};
  switch (type) {
    case EVENTS.TICKET_CREATED:
      return `${who} created the ticket`;
    case EVENTS.TICKET_UPDATED:
      return `${who} updated ${Object.keys(data.changes || {}).join(', ') || 'the ticket'}`;
    case EVENTS.STATUS_CHANGED:
      return `${who} changed status from "${data.from}" to "${data.to}"`;
    case EVENTS.COMMENT_ADDED:
      return `${who} added a comment`;
    case EVENTS.TICKET_RESOLVED:
      return `${who} marked the ticket as resolved`;
    case EVENTS.TICKET_DELETED:
      return `${who} deleted the ticket`;
    default:
      return `${who} performed ${type}`;
  }
}

/** Action: append an immutable audit-trail entry for every domain event. */
async function activityLogHandler(event) {
  const { payload, type } = event;
  await ActivityLog.create({
    ticket: payload.ticketId,
    ticketTitle: payload.ticketTitle,
    actor: payload.actor.id,
    actorName: payload.actor.name,
    actorRole: payload.actor.role,
    type,
    message: describe(event),
    metadata: payload.data || {},
  });
}

module.exports = activityLogHandler;
