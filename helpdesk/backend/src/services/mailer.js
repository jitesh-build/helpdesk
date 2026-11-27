const env = require('../config/env');
const logger = require('../utils/logger');

let transporter;

function getTransporter() {
  if (!env.smtp.host) return null;
  if (!transporter) {
    // Lazy require so the app boots even if SMTP is never used.
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

/** No-op when SMTP is not configured. Never throws into the caller's flow. */
async function sendMail({ to, subject, text }) {
  const t = getTransporter();
  if (!t) return false;
  try {
    await t.sendMail({ from: env.smtp.from, to, subject, text });
    return true;
  } catch (err) {
    logger.warn(`Email to ${to} failed: ${err.message}`);
    return false;
  }
}

module.exports = { sendMail };
