const ActivityLog = require('../models/ActivityLog');
const { buildMeta } = require('../utils/pagination');
const { loadAccessibleTicket } = require('./ticketService');

/** Timeline for one ticket (owner or admin). */
async function listForTicket(user, ticketId, { page, limit }) {
  const ticket = await loadAccessibleTicket(user, ticketId);
  const filter = { ticket: ticket._id };

  const [data, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);
  return { data, meta: buildMeta({ page, limit, total }) };
}

/** Global audit feed (admin only - enforced at the route). */
async function listAll({ page, limit, type, ticket }) {
  const filter = {};
  if (type) filter.type = type;
  if (ticket) filter.ticket = ticket;

  const [data, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);
  return { data, meta: buildMeta({ page, limit, total }) };
}

module.exports = { listForTicket, listAll };
