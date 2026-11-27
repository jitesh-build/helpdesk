const { z } = require('zod');
const { objectId, pagination } = require('./common');
const { EVENTS, ROLES } = require('../constants');

const createComment = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
});

const listComments = z.object({
  page: pagination.page,
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const listNotifications = z.object({
  ...pagination,
  unread: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const listActivity = z.object({
  ...pagination,
  type: z.enum(Object.values(EVENTS)).optional(),
  ticket: objectId.optional(),
});

const listUsers = z.object({
  ...pagination,
  role: z.enum(Object.values(ROLES)).optional(),
  search: z.string().trim().max(100).optional(),
});

module.exports = { createComment, listComments, listNotifications, listActivity, listUsers };
