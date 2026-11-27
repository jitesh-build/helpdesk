const User = require('../models/User');
const { buildMeta, escapeRegex } = require('../utils/pagination');

async function list({ page, limit, role, search }) {
  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [data, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .lean(),
    User.countDocuments(filter),
  ]);
  return { data, meta: buildMeta({ page, limit, total }) };
}

module.exports = { list };
