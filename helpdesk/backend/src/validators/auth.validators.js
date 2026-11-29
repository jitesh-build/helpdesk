const { z } = require('zod');

const email = z.string().trim().toLowerCase().email('Invalid email address').max(254);

// bcrypt only uses the first 72 bytes, so cap length there.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// `role` may be "user" (default) or "admin". The "only one admin" rule is enforced in
// authService.register, not here, because it depends on database state.
const register = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email,
  password,
  role: z.enum(['user', 'admin']).default('user'),
});

const login = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

module.exports = { register, login };