const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const ApiError = require('../utils/ApiError');
const eventBus = require('../events/eventBus');
const { EVENTS } = require('../constants');
const { buildMeta } = require('../utils/pagination');
const { loadAccessibleTicket } = require('./ticketService');

async function listComments(user, ticketId, { page, limit }) {
  const ticket = await loadAccessibleTicket(user, ticketId);

  const [data, total] = await Promise.all([
    Comment.find({ ticket: ticket._id })
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .populate('author', 'name role')
      .lean(),
    Comment.countDocuments({ ticket: ticket._id }),
  ]);

  return { data, meta: buildMeta({ page, limit, total }) };
}

async function addComment(user, ticketId, { body }) {
  // Owners can comment on their own tickets; admins on any ticket.
  const ticket = await loadAccessibleTicket(user, ticketId);

  if (ticket.status === 'closed') {
    throw ApiError.conflict('This ticket is closed and no longer accepts comments');
  }

  const comment = await Comment.create({
    ticket: ticket._id,
    author: user._id,
    authorRole: user.role,
    body,
  });
  await Ticket.updateOne({ _id: ticket._id }, { $inc: { commentsCount: 1 } });

  await eventBus.publish(EVENTS.COMMENT_ADDED, {
    ticketId: ticket._id.toString(),
    ticketTitle: ticket.title,
    ownerId: ticket.createdBy.toString(),
    assigneeId: ticket.assignedTo ? ticket.assignedTo.toString() : null,
    actor: { id: user._id.toString(), name: user.name, role: user.role },
    data: { commentId: comment._id.toString() },
  });

  await comment.populate('author', 'name role');
  return comment;
}

module.exports = { listComments, addComment };
