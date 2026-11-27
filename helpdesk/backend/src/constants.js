const ROLES = Object.freeze({ USER: 'user', ADMIN: 'admin' });

const TICKET_STATUSES = Object.freeze(['open', 'in_progress', 'resolved', 'closed']);
const TICKET_PRIORITIES = Object.freeze(['low', 'medium', 'high', 'urgent']);
const TICKET_CATEGORIES = Object.freeze([
  'general',
  'technical',
  'bug',
  'billing',
  'account',
  'feature_request',
]);

// Numeric weight so "sort by priority" is semantically correct (not alphabetical).
const PRIORITY_WEIGHT = Object.freeze({ low: 1, medium: 2, high: 3, urgent: 4 });

const EVENTS = Object.freeze({
  TICKET_CREATED: 'ticket.created',
  TICKET_UPDATED: 'ticket.updated',
  STATUS_CHANGED: 'ticket.status_changed',
  COMMENT_ADDED: 'ticket.comment_added',
  TICKET_RESOLVED: 'ticket.resolved',
  TICKET_DELETED: 'ticket.deleted',
});

module.exports = {
  ROLES,
  TICKET_STATUSES,
  TICKET_PRIORITIES,
  TICKET_CATEGORIES,
  PRIORITY_WEIGHT,
  EVENTS,
};
