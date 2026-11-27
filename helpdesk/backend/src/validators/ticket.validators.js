const { z } = require('zod');
const { objectId, pagination } = require('./common');
const { TICKET_STATUSES, TICKET_PRIORITIES, TICKET_CATEGORIES } = require('../constants');

const title = z.string().trim().min(3, 'Title must be at least 3 characters').max(150);
const description = z
  .string()
  .trim()
  .min(10, 'Description must be at least 10 characters')
  .max(5000);
const category = z.enum(TICKET_CATEGORIES);
const priority = z.enum(TICKET_PRIORITIES);
const status = z.enum(TICKET_STATUSES);

const createTicket = z.object({
  title,
  description,
  category: category.default('general'),
  priority: priority.default('medium'),
});

// Ticket owner (role: user): may only change the content of the ticket.
// .strict() => sending e.g. `status` returns a 400 instead of being silently ignored.
const updateTicketAsUser = z
  .object({
    title: title.optional(),
    description: description.optional(),
    category: category.optional(),
  })
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'Provide at least one field to update');

// Admin: manages workflow fields only.
const updateTicketAsAdmin = z
  .object({
    status: status.optional(),
    priority: priority.optional(),
    category: category.optional(),
    assignedTo: objectId.nullable().optional(),
  })
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'Provide at least one field to update');

const listTickets = z.object({
  ...pagination,
  status: status.optional(),
  priority: priority.optional(),
  category: category.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['createdAt', 'updatedAt', 'priority', 'status']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  // admin-only filters (ignored for normal users)
  createdBy: objectId.optional(),
  assignedTo: z.union([objectId, z.literal('unassigned')]).optional(),
});

module.exports = { createTicket, updateTicketAsUser, updateTicketAsAdmin, listTickets };
