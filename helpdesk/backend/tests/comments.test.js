const { startDb, stopDb, clearDb, createUser, createTicket, api, bearer } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

describe('comments', () => {
  it('owner and admin can converse; comments are tied to ticket and author', async () => {
    const u = await createUser('user', { name: 'Customer' });
    const admin = await createUser('admin', { name: 'Agent' });
    const t = await createTicket(u.token);
    const id = t.body.data._id;

    const c1 = await api().post(`/api/tickets/${id}/comments`).set(bearer(u.token)).send({ body: 'Any update?' });
    expect(c1.status).toBe(201);
    expect(c1.body.data).toMatchObject({ ticket: id, authorRole: 'user', body: 'Any update?' });
    expect(c1.body.data.author.name).toBe('Customer');

    const c2 = await api().post(`/api/tickets/${id}/comments`).set(bearer(admin.token)).send({ body: 'On it.' });
    expect(c2.status).toBe(201);
    expect(c2.body.data.authorRole).toBe('admin');

    const list = await api().get(`/api/tickets/${id}/comments`).set(bearer(u.token));
    expect(list.body.data.map((c) => c.body)).toEqual(['Any update?', 'On it.']);

    const ticket = await api().get(`/api/tickets/${id}`).set(bearer(u.token));
    expect(ticket.body.data.commentsCount).toBe(2);
  });

  it("a user cannot read or write comments on someone else's ticket", async () => {
    const a = await createUser('user');
    const b = await createUser('user');
    const t = await createTicket(a.token);
    const id = t.body.data._id;
    expect((await api().get(`/api/tickets/${id}/comments`).set(bearer(b.token))).status).toBe(404);
    expect(
      (await api().post(`/api/tickets/${id}/comments`).set(bearer(b.token)).send({ body: 'hi' })).status
    ).toBe(404);
  });

  it('validates the body', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    const res = await api()
      .post(`/api/tickets/${t.body.data._id}/comments`)
      .set(bearer(u.token))
      .send({ body: '   ' });
    expect(res.status).toBe(400);
  });

  it('closed tickets do not accept comments', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'closed' });
    const res = await api().post(`/api/tickets/${id}/comments`).set(bearer(u.token)).send({ body: 'hello?' });
    expect(res.status).toBe(409);
  });
});
