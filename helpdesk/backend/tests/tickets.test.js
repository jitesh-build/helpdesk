const { startDb, stopDb, clearDb, createUser, createTicket, api, bearer } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

describe('ticket creation', () => {
  it('creates a ticket with defaults owned by the caller', async () => {
    const { token, user } = await createUser('user');
    const res = await createTicket(token);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'open', priority: 'medium', category: 'general' });
    expect(res.body.data.createdBy._id).toBe(user.id);
    expect(res.body.data.priorityWeight).toBeUndefined();
  });

  it('ignores attempts to set status/createdBy on creation', async () => {
    const { token, user } = await createUser('user');
    const other = await createUser('user');
    const res = await createTicket(token, { status: 'resolved', createdBy: other.user.id });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('open');
    expect(res.body.data.createdBy._id).toBe(user.id);
  });

  it('validates input', async () => {
    const { token } = await createUser('user');
    const res = await createTicket(token, { title: 'x', priority: 'asap' });
    expect(res.status).toBe(400);
  });

  it('requires authentication', async () => {
    expect((await api().post('/api/tickets').send({})).status).toBe(401);
  });
});

describe('ticket visibility', () => {
  it('users only see their own tickets; admins see all', async () => {
    const a = await createUser('user');
    const b = await createUser('user');
    const admin = await createUser('admin');
    await createTicket(a.token, { title: 'Ticket from A' });
    await createTicket(b.token, { title: 'Ticket from B' });

    const mine = await api().get('/api/tickets').set(bearer(a.token));
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0].title).toBe('Ticket from A');

    const all = await api().get('/api/tickets').set(bearer(admin.token));
    expect(all.body.data).toHaveLength(2);
    expect(all.body.meta.total).toBe(2);
  });

  it("returns 404 (not 403) for another user's ticket", async () => {
    const a = await createUser('user');
    const b = await createUser('user');
    const t = await createTicket(a.token);
    const id = t.body.data._id;

    expect((await api().get(`/api/tickets/${id}`).set(bearer(b.token))).status).toBe(404);
    expect(
      (await api().patch(`/api/tickets/${id}`).set(bearer(b.token)).send({ title: 'hacked!' })).status
    ).toBe(404);
    expect((await api().delete(`/api/tickets/${id}`).set(bearer(b.token))).status).toBe(404);
  });

  it('rejects malformed ids', async () => {
    const { token } = await createUser('user');
    expect((await api().get('/api/tickets/not-an-id').set(bearer(token))).status).toBe(400);
  });

  it('users cannot use admin-only filters to see other tickets', async () => {
    const a = await createUser('user');
    const b = await createUser('user');
    await createTicket(b.token);
    const res = await api().get(`/api/tickets?createdBy=${b.user.id}`).set(bearer(a.token));
    expect(res.body.data).toHaveLength(0);
  });
});

describe('filtering, searching, sorting, pagination (admin)', () => {
  it('filters by status and priority and paginates', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t1 = await createTicket(u.token, { title: 'Login broken', priority: 'urgent' });
    await createTicket(u.token, { title: 'Billing question', priority: 'low' });
    await createTicket(u.token, { title: 'Another bug', priority: 'urgent' });
    await api()
      .patch(`/api/tickets/${t1.body.data._id}`)
      .set(bearer(admin.token))
      .send({ status: 'in_progress' });

    const byStatus = await api().get('/api/tickets?status=in_progress').set(bearer(admin.token));
    expect(byStatus.body.data).toHaveLength(1);

    const byPriority = await api().get('/api/tickets?priority=urgent').set(bearer(admin.token));
    expect(byPriority.body.data).toHaveLength(2);

    const both = await api()
      .get('/api/tickets?priority=urgent&status=open')
      .set(bearer(admin.token));
    expect(both.body.data).toHaveLength(1);

    const page = await api().get('/api/tickets?limit=2&page=2').set(bearer(admin.token));
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('searches title/description case-insensitively and escapes regex input', async () => {
    const u = await createUser('user');
    await createTicket(u.token, { title: 'Password reset fails' });
    await createTicket(u.token, { title: 'Something else entirely' });

    const hit = await api().get('/api/tickets?search=PASS').set(bearer(u.token));
    expect(hit.body.data).toHaveLength(1);

    const weird = await api().get('/api/tickets?search=(.*').set(bearer(u.token));
    expect(weird.status).toBe(200);
  });

  it('sorts by priority using severity, not alphabetically', async () => {
    const u = await createUser('user');
    await createTicket(u.token, { title: 'low one', priority: 'low' });
    await createTicket(u.token, { title: 'urgent one', priority: 'urgent' });
    await createTicket(u.token, { title: 'high one', priority: 'high' });
    const res = await api().get('/api/tickets?sort=priority&order=desc').set(bearer(u.token));
    expect(res.body.data.map((t) => t.priority)).toEqual(['urgent', 'high', 'low']);
  });

  it('rejects operator injection via query string', async () => {
    const { token } = await createUser('admin');
    const res = await api().get('/api/tickets?status[$ne]=open').set(bearer(token));
    expect(res.status).toBe(400);
  });
});

describe('updating tickets', () => {
  it('owner can edit content while the ticket is open', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    const res = await api()
      .patch(`/api/tickets/${t.body.data._id}`)
      .set(bearer(u.token))
      .send({ title: 'Updated title', category: 'bug' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Updated title', category: 'bug' });
  });

  it('owner cannot change status or priority (400)', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    const res = await api()
      .patch(`/api/tickets/${t.body.data._id}`)
      .set(bearer(u.token))
      .send({ status: 'resolved' });
    expect(res.status).toBe(400);
  });

  it('owner cannot edit once an admin has started working on it (409)', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'in_progress' });
    const res = await api().patch(`/api/tickets/${id}`).set(bearer(u.token)).send({ title: 'Too late' });
    expect(res.status).toBe(409);
  });

  it('admin can update status, priority and assignee; sets resolvedAt', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;

    const res = await api()
      .patch(`/api/tickets/${id}`)
      .set(bearer(admin.token))
      .send({ status: 'resolved', priority: 'high', assignedTo: admin.user.id });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'resolved', priority: 'high' });
    expect(res.body.data.assignedTo._id).toBe(admin.user.id);
    expect(res.body.data.resolvedAt).toBeTruthy();

    const reopened = await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'open' });
    expect(reopened.body.data.resolvedAt).toBeNull();
  });

  it('admin cannot assign a ticket to a non-admin', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const res = await api()
      .patch(`/api/tickets/${t.body.data._id}`)
      .set(bearer(admin.token))
      .send({ assignedTo: u.user.id });
    expect(res.status).toBe(400);
  });

  it('rejects an empty update', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    expect((await api().patch(`/api/tickets/${t.body.data._id}`).set(bearer(u.token)).send({})).status).toBe(400);
  });
});

describe('deleting tickets', () => {
  it('owner can delete an open ticket (and its comments)', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().post(`/api/tickets/${id}/comments`).set(bearer(u.token)).send({ body: 'hello' });

    expect((await api().delete(`/api/tickets/${id}`).set(bearer(u.token))).status).toBe(204);
    expect((await api().get(`/api/tickets/${id}`).set(bearer(u.token))).status).toBe(404);
    const Comment = require('../src/models/Comment');
    expect(await Comment.countDocuments({ ticket: id })).toBe(0);
  });

  it('owner cannot delete a ticket once it is in progress; admin can', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'in_progress' });

    expect((await api().delete(`/api/tickets/${id}`).set(bearer(u.token))).status).toBe(409);
    expect((await api().delete(`/api/tickets/${id}`).set(bearer(admin.token))).status).toBe(204);
  });
});

describe('stats', () => {
  it('scopes statistics by role', async () => {
    const a = await createUser('user');
    const b = await createUser('user');
    const admin = await createUser('admin');
    await createTicket(a.token, { priority: 'urgent' });
    await createTicket(b.token);
    await createTicket(b.token);

    const userStats = await api().get('/api/stats').set(bearer(a.token));
    expect(userStats.body.data.total).toBe(1);
    expect(userStats.body.data.byPriority.urgent).toBe(1);

    const adminStats = await api().get('/api/stats').set(bearer(admin.token));
    expect(adminStats.body.data.total).toBe(3);
    expect(adminStats.body.data.byStatus.open).toBe(3);
    expect(adminStats.body.data.unassigned).toBe(3);
  });
});
