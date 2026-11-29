const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/token');
const { ROLES } = require('../constants');

/** True while no admin account exists yet (only one admin is allowed). */
async function isAdminAvailable() {
  return (await User.exists({ role: ROLES.ADMIN })) === null;
}

async function register({ name, email, password, role = ROLES.USER }) {
  const existing = await User.findOne({ email });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  if (role === ROLES.ADMIN && !(await isAdminAvailable())) {
    throw ApiError.conflict('An admin account already exists. Please register as a user.');
  }

  const user = await User.create({ name, email, password, role });
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email / wrong password: do not leak which accounts exist.
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  return { user, token: signToken(user) };
}

module.exports = { register, login, isAdminAvailable };