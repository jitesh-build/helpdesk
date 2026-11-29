const express = require('express');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../constants');
const { idParam } = require('../validators/common');
const authV = require('../validators/auth.validators');
const ticketV = require('../validators/ticket.validators');
const miscV = require('../validators/misc.validators');
const auth = require('../controllers/authController');
const tickets = require('../controllers/ticketController');
const misc = require('../controllers/miscController');

const router = express.Router();

// ---------- Auth ----------
// Strict limiter on credential endpoints to slow down brute force attempts.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    error: { message: 'Too many attempts, please try again later', code: 'RATE_LIMITED' },
  },
});

router.post('/auth/register', authLimiter, validate({ body: authV.register }), auth.register);
router.post('/auth/login', authLimiter, validate({ body: authV.login }), auth.login);
router.get('/auth/admin-available', auth.adminAvailable);
router.get('/auth/me', authenticate, auth.me);

// ---------- Tickets (all require login; ownership enforced in the service layer) ----------
// Admin and user get different update schemas: users edit content, admins manage workflow.
const validateTicketUpdate = (req, res, next) =>
  validate({
    params: idParam,
    body: req.user.role === ROLES.ADMIN ? ticketV.updateTicketAsAdmin : ticketV.updateTicketAsUser,
  })(req, res, next);

router.post('/tickets', authenticate, validate({ body: ticketV.createTicket }), tickets.create);
router.get('/tickets', authenticate, validate({ query: ticketV.listTickets }), tickets.list);
router.get('/tickets/:id', authenticate, validate({ params: idParam }), tickets.getOne);
router.patch('/tickets/:id', authenticate, validateTicketUpdate, tickets.update);
router.delete('/tickets/:id', authenticate, validate({ params: idParam }), tickets.remove);

router.get(
  '/tickets/:id/comments',
  authenticate,
  validate({ params: idParam, query: miscV.listComments }),
  tickets.listComments
);
router.post(
  '/tickets/:id/comments',
  authenticate,
  validate({ params: idParam, body: miscV.createComment }),
  tickets.addComment
);
router.get(
  '/tickets/:id/activity',
  authenticate,
  validate({ params: idParam, query: miscV.listActivity.pick({ page: true, limit: true }) }),
  tickets.listActivity
);

// ---------- Stats & notifications ----------
router.get('/stats', authenticate, misc.stats);

router.get(
  '/notifications',
  authenticate,
  validate({ query: miscV.listNotifications }),
  misc.listNotifications
);
router.patch('/notifications/read-all', authenticate, misc.markAllNotificationsRead);
router.patch(
  '/notifications/:id/read',
  authenticate,
  validate({ params: idParam }),
  misc.markNotificationRead
);

// ---------- Admin only ----------
router.get(
  '/admin/activity',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ query: miscV.listActivity }),
  misc.adminActivity
);
router.get(
  '/admin/users',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ query: miscV.listUsers }),
  misc.adminUsers
);

module.exports = router;