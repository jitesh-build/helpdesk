const { z } = require('zod');

const email = z.string().trim().toLowerCase().email('Invalid email address').max(254);

// bcrypt only uses the first 72 bytes, so cap length there.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// Note: `role` is deliberately NOT accepted. zod strips unknown keys, so a client
// sending { role: "admin" } cannot escalate privileges. Admins are created via seed.
const register = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email,
  password,
});

const login = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

module.exports = { register, login };
