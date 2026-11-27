const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { signToken } = require('../src/utils/token');

let mongod;

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}

async function stopDb() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

let counter = 0;
async function createUser(role = 'user', overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: overrides.name || `${role}-${counter}`,
    email: overrides.email || `${role}${counter}@test.com`,
    password: 'Password1',
    role,
  });
  return { user, token: signToken(user) };
}

const api = () => request(app);
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

async function createTicket(token, overrides = {}) {
  const res = await api()
    .post('/api/tickets')
    .set(bearer(token))
    .send({
      title: 'Printer is on fire',
      description: 'The office printer is smoking, please help.',
      ...overrides,
    });
  return res;
}

module.exports = { startDb, stopDb, clearDb, createUser, createTicket, api, bearer };
