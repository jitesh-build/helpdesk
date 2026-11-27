const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const { buildMeta } = require('../utils/pagination');

async function list(user, { page, limit, unread }) {
  const filter = { recipient: user._id };
  if (unread) filter.read = false;

  const [data, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: user._id, read: false }),
  ]);

  return { data, meta: { ...buildMeta({ page, limit, total }), unreadCount } };
}

async function markRead(user, id) {
  // recipient in the filter => users can only touch their own notifications
  const n = await Notification.findOneAndUpdate(
    { _id: id, recipient: user._id },
    { read: true },
    { new: true }
  ).select('-__v');
  if (!n) throw ApiError.notFound('Notification not found');
  return n;
}

async function markAllRead(user) {
  const res = await Notification.updateMany({ recipient: user._id, read: false }, { read: true });
  return { updated: res.modifiedCount };
}

module.exports = { list, markRead, markAllRead };
