/* Creates an admin, a demo user and a few sample tickets. Safe to run repeatedly. */
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const { ROLES } = require('../constants');

async function upsertUser({ name, email, password, role }) {
  let user = await User.findOne({ email });
  if (user) {
    console.log(`= exists: ${email} (${user.role})`);
    return user;
  }
  user = await User.create({ name, email, password, role });
  console.log(`+ created ${role}: ${email}`);
  return user;
}

async function run() {
  await connectDB();

  // Only one admin may exist: reuse it if someone already registered as admin in the UI.
  const existingAdmin = await User.findOne({ role: ROLES.ADMIN });
  if (existingAdmin) console.log(`= admin already exists: ${existingAdmin.email}`);
  const admin =
    existingAdmin ||
    (await upsertUser({
      name: env.seed.adminName,
      email: env.seed.adminEmail,
      password: env.seed.adminPassword,
      role: ROLES.ADMIN,
    }));
  const demo = await upsertUser({
    name: 'Demo User',
    email: 'user@helpdesk.com',
    password: 'User@12345',
    role: ROLES.USER,
  });

  if ((await Ticket.countDocuments({ createdBy: demo._id })) === 0) {
    await Ticket.create([
      {
        title: 'Cannot reset my password',
        description: 'The reset email never arrives even after several attempts.',
        category: 'account',
        priority: 'high',
        createdBy: demo._id,
      },
      {
        title: 'Invoice shows the wrong amount',
        description: 'My October invoice was charged twice. Please check and refund.',
        category: 'billing',
        priority: 'urgent',
        status: 'in_progress',
        assignedTo: admin._id,
        createdBy: demo._id,
      },
      {
        title: 'Add dark mode to the dashboard',
        description: 'It would be great to have a dark theme for late night work.',
        category: 'feature_request',
        priority: 'low',
        createdBy: demo._id,
      },
    ]);
    console.log('+ created 3 sample tickets');
  }

  console.log('\nLogin credentials');
  if (!existingAdmin) console.log(`  admin: ${env.seed.adminEmail} / ${env.seed.adminPassword}`);
  console.log('  user : user@helpdesk.com / User@12345');
  console.log('Change these passwords before using a real deployment.');
}

run()
  .then(() => mongoose.disconnect())
  .catch(async (err) => {
    console.error(err);
    await mongoose.disconnect();
    process.exit(1);
  });