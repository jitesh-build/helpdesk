const Notification = require('../../models/Notification');
const User = require('../../models/User');
const { EVENTS, ROLES } = require('../../constants');
const { sendMail } = require('../../services/mailer');

/**
 * Who should be told about this event?
 *  - Customer actions (create / edit / comment) -> staff: the assignee, or all admins if unassigned.
 *  - Admin actions (status / edit / comment / delete) -> the ticket owner.
 *  - The actor is never notified about their own action.
 */
async function resolveRecipients({ type, payload }) {
  const actorId = payload.actor.id;
  const ownerId = payload.ownerId;
  const actorIsOwner = actorId === ownerId;

  const staff = async () => {
    if (payload.assigneeId) return User.find({ _id: payload.assigneeId });
    return User.find({ role: ROLES.ADMIN });
  };
  const owner = () => User.find({ _id: ownerId });

  let users = [];
  switch (type) {
    case EVENTS.TICKET_CREATED:
      users = await User.find({ role: ROLES.ADMIN });
      break;
    case EVENTS.STATUS_CHANGED:
      // The "resolved" transition is announced by TICKET_RESOLVED; avoid a duplicate.
      if (payload.data?.to === 'resolved') return [];
      users = await owner();
      break;
    case EVENTS.TICKET_RESOLVED:
      users = await owner();
      break;
    case EVENTS.TICKET_UPDATED:
    case EVENTS.COMMENT_ADDED:
      users = actorIsOwner ? await staff() : await owner();
      break;
    case EVENTS.TICKET_DELETED:
      users = actorIsOwner ? [] : await owner();
      break;
    default:
      users = [];
  }

  return users.filter((u) => u.id !== actorId);
}

function buildMessage({ type, payload }) {
  const who = payload.actor.name;
  const title = `"${payload.ticketTitle}"`;
  const data = payload.data || {};
  switch (type) {
    case EVENTS.TICKET_CREATED:
      return `${who} created a new ticket ${title}`;
    case EVENTS.TICKET_UPDATED:
      return `${who} updated ticket ${title}`;
    case EVENTS.STATUS_CHANGED:
      return `Ticket ${title} moved from ${data.from} to ${data.to}`;
    case EVENTS.COMMENT_ADDED:
      return `${who} commented on ticket ${title}`;
    case EVENTS.TICKET_RESOLVED:
      return `Ticket ${title} was marked as resolved`;
    case EVENTS.TICKET_DELETED:
      return `${who} deleted ticket ${title}`;
    default:
      return `Update on ticket ${title}`;
  }
}

/** Action: create in-app notifications (and optionally send an email) for relevant users. */
async function notificationHandler(event) {
  const recipients = await resolveRecipients(event);
  if (recipients.length === 0) return;

  const message = buildMessage(event);

  await Notification.insertMany(
    recipients.map((u) => ({
      recipient: u._id,
      ticket: event.payload.ticketId,
      type: event.type,
      message,
    }))
  );

  // Email is best-effort and only active when SMTP_HOST is configured.
  await Promise.allSettled(
    recipients.map((u) =>
      sendMail({ to: u.email, subject: `[Helpdesk] ${message}`, text: message })
    )
  );
}

module.exports = notificationHandler;
