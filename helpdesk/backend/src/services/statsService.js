const Ticket = require('../models/Ticket');
const { ROLES, TICKET_STATUSES, TICKET_PRIORITIES, TICKET_CATEGORIES } = require('../constants');

const toMap = (rows, keys) => {
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  rows.forEach((r) => {
    out[r._id] = r.n;
  });
  return out;
};
const count = (rows) => (rows[0] ? rows[0].n : 0);

/** Ticket statistics. Admins see everything; users see only their own tickets. */
async function getStats(user) {
  const admin = user.role === ROLES.ADMIN;
  const match = admin ? {} : { createdBy: user._id };
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const group = (field) => [{ $group: { _id: `$${field}`, n: { $sum: 1 } } }];

  const [result] = await Ticket.aggregate([
    { $match: match },
    {
      $facet: {
        total: [{ $count: 'n' }],
        byStatus: group('status'),
        byPriority: group('priority'),
        byCategory: group('category'),
        createdLast7Days: [{ $match: { createdAt: { $gte: since } } }, { $count: 'n' }],
        unassigned: [
          { $match: { assignedTo: null, status: { $in: ['open', 'in_progress'] } } },
          { $count: 'n' },
        ],
        resolution: [
          { $match: { resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
        ],
      },
    },
  ]);

  const avgMs = result.resolution[0] ? result.resolution[0].avgMs : null;

  return {
    scope: admin ? 'all' : 'mine',
    total: count(result.total),
    byStatus: toMap(result.byStatus, TICKET_STATUSES),
    byPriority: toMap(result.byPriority, TICKET_PRIORITIES),
    byCategory: toMap(result.byCategory, TICKET_CATEGORIES),
    createdLast7Days: count(result.createdLast7Days),
    unassigned: admin ? count(result.unassigned) : undefined,
    avgResolutionHours: avgMs === null ? null : Math.round((avgMs / 36e5) * 10) / 10,
  };
}

module.exports = { getStats };
