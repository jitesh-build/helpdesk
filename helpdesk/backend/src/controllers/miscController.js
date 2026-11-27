const asyncHandler = require('../utils/asyncHandler');
const statsService = require('../services/statsService');
const notificationService = require('../services/notificationService');
const activityService = require('../services/activityService');
const userService = require('../services/userService');

exports.stats = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await statsService.getStats(req.user) });
});

exports.listNotifications = asyncHandler(async (req, res) => {
  const { data, meta } = await notificationService.list(req.user, req.query);
  res.json({ success: true, data, meta });
});

exports.markNotificationRead = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await notificationService.markRead(req.user, req.params.id) });
});

exports.markAllNotificationsRead = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await notificationService.markAllRead(req.user) });
});

exports.adminActivity = asyncHandler(async (req, res) => {
  const { data, meta } = await activityService.listAll(req.query);
  res.json({ success: true, data, meta });
});

exports.adminUsers = asyncHandler(async (req, res) => {
  const { data, meta } = await userService.list(req.query);
  res.json({ success: true, data, meta });
});
