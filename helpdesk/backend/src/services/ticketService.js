const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const eventBus = require('../events/eventBus');
const { EVENTS, ROLES } = require('../constants');
const { buildMeta, escapeRegex } = require('../utils/pagination');

const POPULATE = [
  { path: 'createdBy', select: 'name email' },
  { path: 'assignedTo', select: 'name email' },
];

const isAdmin = (user) => user.role === ROLES.ADMIN;
const idOf = (v) => (v ? (v._id || v).toString() : null);

function eventPayload(ticket, user, data = {}) {
  return {
    ticketId: ticket._id.toString(),
    ticketTitle: ticket.title,
    ownerId: idOf(ticket.createdBy),
    assigneeId: idOf(ticket.assignedTo),
    actor: { id: user._id.toString(), name: user.name, role: user.role },
    data,
  };
}

/**
 * Single access-control choke point for "one ticket" operations.
 * Non-admins can only ever load their own tickets; anything else is reported as
 * 404 (not 403) so ticket ids of other users cannot be probed.
 */
async function loadAccessibleTicket(user, id) {
  const filter = { _id: id };
  if (!isAdmin(user)) filter.createdBy = user._id;
  const ticket = await Ticket.findOne(filter);
  if (!ticket) throw ApiError.notFound('Ticket not found');
  return ticket;
}

async function createTicket(user, data) {
  const ticket = await Ticket.create({ ...data, createdBy: user._id });
  await eventBus.publish(
    EVENTS.TICKET_CREATED,
    eventPayload(ticket, user, { category: ticket.category, priority: ticket.priority })
  );
  await ticket.populate(POPULATE);
  return ticket;
}

async function listTickets(user, query) {
  const { page, limit, status, priority, category, search, sort, order } = query;
  const filter = {};

  if (isAdmin(user)) {
    if (query.createdBy) filter.createdBy = query.createdBy;
    if (query.assignedTo === 'unassigned') filter.assignedTo = null;
    else if (query.assignedTo) filter.assignedTo = query.assignedTo;
  } else {
    filter.createdBy = user._id; // hard scoping - users never see other users' tickets
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }

  const sortField = sort === 'priority' ? 'priorityWeight' : sort;
  const sortSpec = { [sortField]: order === 'asc' ? 1 : -1, _id: -1 };

  const [data, total] = await Promise.all([
    Ticket.find(filter)
      .select('-__v -priorityWeight')
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(POPULATE)
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  return { data, meta: buildMeta({ page, limit, total }) };
}

async function getTicket(user, id) {
  const ticket = await loadAccessibleTicket(user, id);
  await ticket.populate(POPULATE);
  return ticket;
}

async function updateTicket(user, id, data) {
  const ticket = await loadAccessibleTicket(user, id);

  if (!isAdmin(user) && ticket.status !== 'open') {
    throw ApiError.conflict('Only open tickets can be edited. Add a comment instead.');
  }

  if (data.assignedTo) {
    const assignee = await User.findOne({ _id: data.assignedTo, role: ROLES.ADMIN });
    if (!assignee) throw ApiError.badRequest('assignedTo must be the id of an admin user');
  }

  // Work out what actually changed
  const changes = {};
  for (const [field, next] of Object.entries(data)) {
    const current = field === 'assignedTo' ? idOf(ticket.assignedTo) : ticket[field];
    const normalizedNext = field === 'assignedTo' ? next || null : next;
    if (current !== normalizedNext) {
      changes[field] = { from: current, to: normalizedNext };
      ticket[field] = normalizedNext;
    }
  }

  if (Object.keys(changes).length === 0) {
    await ticket.populate(POPULATE);
    return ticket; // nothing to do, no events
  }

  if (changes.status) {
    const to = changes.status.to;
    if (to === 'resolved') {
      ticket.resolvedAt = new Date();
      ticket.closedAt = null;
    } else if (to === 'closed') {
      ticket.closedAt = new Date();
    } else {
      ticket.resolvedAt = null;
      ticket.closedAt = null;
    }
  }

  await ticket.save();

  const { status: statusChange, ...detailChanges } = changes;

  if (Object.keys(detailChanges).length > 0) {
    await eventBus.publish(
      EVENTS.TICKET_UPDATED,
      eventPayload(ticket, user, { changes: detailChanges })
    );
  }
  if (statusChange) {
    await eventBus.publish(
      EVENTS.STATUS_CHANGED,
      eventPayload(ticket, user, { from: statusChange.from, to: statusChange.to })
    );
    if (statusChange.to === 'resolved') {
      await eventBus.publish(EVENTS.TICKET_RESOLVED, eventPayload(ticket, user));
    }
  }

  await ticket.populate(POPULATE);
  return ticket;
}

async function deleteTicket(user, id) {
  const ticket = await loadAccessibleTicket(user, id);

  if (!isAdmin(user) && ticket.status !== 'open') {
    throw ApiError.conflict('Only open tickets can be deleted');
  }

  const payload = eventPayload(ticket, user);

  await Promise.all([
    Comment.deleteMany({ ticket: ticket._id }),
    Notification.deleteMany({ ticket: ticket._id }),
  ]);
  await ticket.deleteOne();

  // Published after deletion; activity log keeps the audit trail (title is snapshotted).
  await eventBus.publish(EVENTS.TICKET_DELETED, payload);
}

module.exports = {
  createTicket,
  listTickets,
  getTicket,
  updateTicket,
  deleteTicket,
  loadAccessibleTicket,
};
