require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const jwtSecret =
  process.env.JWT_SECRET ||
  (isProd ? undefined : 'dev-only-insecure-secret-change-me-please-32chars');

if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production');
}
if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

const mongoUri =
  process.env.MONGODB_URI || (isProd ? undefined : 'mongodb://127.0.0.1:27017/helpdesk');

if (!mongoUri && !isTest) {
  throw new Error('MONGODB_URI must be set in production');
}

const toList = (value) =>
  (value || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

module.exports = {
  nodeEnv,
  isProd,
  isTest,
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  bcryptRounds: isTest ? 4 : parseInt(process.env.BCRYPT_ROUNDS, 10) || 12,
  corsOrigins: toList(process.env.CORS_ORIGIN || 'http://localhost:5173'),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'Helpdesk <no-reply@helpdesk.local>',
  },
  seed: {
    adminName: process.env.SEED_ADMIN_NAME || 'Helpdesk Admin',
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@helpdesk.com',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  },
};
