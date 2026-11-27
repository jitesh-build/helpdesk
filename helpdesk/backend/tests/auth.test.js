const { startDb, stopDb, clearDb, createUser, api, bearer } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

describe('POST /api/auth/register', () => {
  const payload = { name: 'Alice', email: 'Alice@Example.com', password: 'Secret123' };

  it('registers a user, normalises email and never returns the password', async () => {
    const res = await api().post('/api/auth/register').send(payload);
    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('cannot escalate privileges by sending role=admin', async () => {
    const res = await api().post('/api/auth/register').send({ ...payload, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
  });

  it('rejects duplicate emails with 409', async () => {
    await api().post('/api/auth/register').send(payload);
    const res = await api().post('/api/auth/register').send(payload);
    expect(res.status).toBe(409);
  });

  it('validates input', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'A', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects NoSQL-injection style payloads', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    await createUser('user', { email: 'bob@test.com' });
    const res = await api().post('/api/auth/login').send({ email: 'bob@test.com', password: 'Password1' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('returns the same 401 for wrong password and unknown email', async () => {
    await createUser('user', { email: 'bob@test.com' });
    const wrongPw = await api().post('/api/auth/login').send({ email: 'bob@test.com', password: 'Wrong1234' });
    const unknown = await api().post('/api/auth/login').send({ email: 'x@test.com', password: 'Password1' });
    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(unknown.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('requires a token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set(bearer('garbage'))).status).toBe(401);
  });

  it('returns the current user', async () => {
    const { token, user } = await createUser('admin');
    const res = await api().get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.id || res.body.data.user._id).toBe(user.id);
    expect(res.body.data.user.role).toBe('admin');
  });

  it('rejects a valid token whose user was deleted', async () => {
    const { token, user } = await createUser('user');
    await user.deleteOne();
    expect((await api().get('/api/auth/me').set(bearer(token))).status).toBe(401);
  });
});

describe('role based access', () => {
  it('blocks normal users from admin routes', async () => {
    const { token } = await createUser('user');
    expect((await api().get('/api/admin/users').set(bearer(token))).status).toBe(403);
    expect((await api().get('/api/admin/activity').set(bearer(token))).status).toBe(403);
  });

  it('allows admins', async () => {
    const { token } = await createUser('admin');
    expect((await api().get('/api/admin/users').set(bearer(token))).status).toBe(200);
  });
});
