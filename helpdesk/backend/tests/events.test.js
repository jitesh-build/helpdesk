const { startDb, stopDb, clearDb, createUser, createTicket, api, bearer } = require('./helpers');
const ActivityLog = require('../src/models/ActivityLog');
const Notification = require('../src/models/Notification');
const eventBus = require('../src/events/eventBus');
const { EventBus } = require('../src/events/eventBus');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

const types = async (ticketId) =>
  (await ActivityLog.find({ ticket: ticketId }).sort({ createdAt: 1, _id: 1 })).map((l) => l.type);

describe('EventBus', () => {
  it('delivers to specific and wildcard subscribers', async () => {
    const bus = new EventBus();
    const calls = [];
    bus.subscribe('a', () => calls.push('specific'));
    bus.subscribe('*', () => calls.push('wildcard'));
    await bus.publish('a', {});
    await bus.publish('b', {});
    expect(calls).toEqual(['specific', 'wildcard', 'wildcard']);
  });

  it('isolates failing handlers', async () => {
    const bus = new EventBus();
    const ok = jest.fn();
    bus.subscribe('a', () => {
      throw new Error('boom');
    });
    bus.subscribe('a', ok);
    await expect(bus.publish('a', {})).resolves.toBeDefined();
    expect(ok).toHaveBeenCalled();
  });
});

describe('ticket lifecycle events', () => {
  it('ticket.created -> activity log entry + notification for every admin', async () => {
    const u = await createUser('user');
    const admin1 = await createUser('admin');
    const admin2 = await createUser('admin');

    const t = await createTicket(u.token);
    const id = t.body.data._id;

    expect(await types(id)).toEqual(['ticket.created']);
    const notes = await Notification.find({ ticket: id });
    expect(notes.map((n) => n.recipient.toString()).sort()).toEqual(
      [admin1.user.id, admin2.user.id].sort()
    );
    expect(notes.every((n) => n.type === 'ticket.created' && !n.read)).toBe(true);
  });

  it('ticket.updated by the owner notifies admins', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await Notification.deleteMany({});

    await api().patch(`/api/tickets/${id}`).set(bearer(u.token)).send({ title: 'New title here' });

    expect(await types(id)).toEqual(['ticket.created', 'ticket.updated']);
    const notes = await Notification.find({ type: 'ticket.updated' });
    expect(notes).toHaveLength(1);
    expect(notes[0].recipient.toString()).toBe(admin.user.id);
  });

  it('no-op updates emit no events', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().patch(`/api/tickets/${id}`).set(bearer(u.token)).send({ title: t.body.data.title });
    expect(await types(id)).toEqual(['ticket.created']);
  });

  it('status change -> logs change and notifies the owner only', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await Notification.deleteMany({});

    await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'in_progress' });

    const log = await ActivityLog.findOne({ type: 'ticket.status_changed' });
    expect(log.metadata).toMatchObject({ from: 'open', to: 'in_progress' });
    expect(log.actorRole).toBe('admin');

    const notes = await Notification.find({});
    expect(notes).toHaveLength(1);
    expect(notes[0].recipient.toString()).toBe(u.user.id);
  });

  it('resolving -> status_changed + resolved logged, owner gets ONE notification', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await Notification.deleteMany({});

    await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'resolved' });

    expect(await types(id)).toEqual(['ticket.created', 'ticket.status_changed', 'ticket.resolved']);
    const notes = await Notification.find({});
    expect(notes).toHaveLength(1);
    expect(notes[0].type).toBe('ticket.resolved');
  });

  it('comment from admin notifies owner; comment from owner notifies admins; never the author', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await Notification.deleteMany({});

    await api().post(`/api/tickets/${id}/comments`).set(bearer(admin.token)).send({ body: 'Working on it' });
    let notes = await Notification.find({ type: 'ticket.comment_added' });
    expect(notes.map((n) => n.recipient.toString())).toEqual([u.user.id]);

    await Notification.deleteMany({});
    await api().post(`/api/tickets/${id}/comments`).set(bearer(u.token)).send({ body: 'Thanks!' });
    notes = await Notification.find({ type: 'ticket.comment_added' });
    expect(notes.map((n) => n.recipient.toString())).toEqual([admin.user.id]);
  });

  it('owner comment notifies only the assigned admin when assigned', async () => {
    const u = await createUser('user');
    const assigned = await createUser('admin');
    await createUser('admin'); // other admin should NOT be notified
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().patch(`/api/tickets/${id}`).set(bearer(assigned.token)).send({ assignedTo: assigned.user.id });
    await Notification.deleteMany({});

    await api().post(`/api/tickets/${id}/comments`).set(bearer(u.token)).send({ body: 'ping' });
    const notes = await Notification.find({});
    expect(notes.map((n) => n.recipient.toString())).toEqual([assigned.user.id]);
  });

  it('activity log survives ticket deletion', async () => {
    const u = await createUser('user');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().delete(`/api/tickets/${id}`).set(bearer(u.token));
    expect(await types(id)).toEqual(['ticket.created', 'ticket.deleted']);
  });

  it('a failing handler never breaks the request', async () => {
    const u = await createUser('user');
    const spy = jest.spyOn(ActivityLog, 'create').mockRejectedValue(new Error('db down'));
    const res = await createTicket(u.token);
    expect(res.status).toBe(201);
    spy.mockRestore();
  });
});

describe('activity + notification endpoints', () => {
  it('owner sees their ticket timeline; others get 404; admin sees global feed', async () => {
    const u = await createUser('user');
    const other = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;

    const own = await api().get(`/api/tickets/${id}/activity`).set(bearer(u.token));
    expect(own.status).toBe(200);
    expect(own.body.data).toHaveLength(1);

    expect((await api().get(`/api/tickets/${id}/activity`).set(bearer(other.token))).status).toBe(404);

    const feed = await api().get('/api/admin/activity').set(bearer(admin.token));
    expect(feed.status).toBe(200);
    expect(feed.body.meta.total).toBe(1);
  });

  it('notifications: list, unread count, mark read, mark all read, isolation', async () => {
    const u = await createUser('user');
    const admin = await createUser('admin');
    const t = await createTicket(u.token);
    const id = t.body.data._id;
    await api().patch(`/api/tickets/${id}`).set(bearer(admin.token)).send({ status: 'in_progress' });
    await api().post(`/api/tickets/${id}/comments`).set(bearer(admin.token)).send({ body: 'hi' });

    const list = await api().get('/api/notifications').set(bearer(u.token));
    expect(list.body.data).toHaveLength(2);
    expect(list.body.meta.unreadCount).toBe(2);

    // another user cannot mark my notification as read
    const stranger = await createUser('user');
    const nid = list.body.data[0]._id;
    expect((await api().patch(`/api/notifications/${nid}/read`).set(bearer(stranger.token))).status).toBe(404);

    const one = await api().patch(`/api/notifications/${nid}/read`).set(bearer(u.token));
    expect(one.body.data.read).toBe(true);

    const all = await api().patch('/api/notifications/read-all').set(bearer(u.token));
    expect(all.body.data.updated).toBe(1);

    const after = await api().get('/api/notifications?unread=true').set(bearer(u.token));
    expect(after.body.data).toHaveLength(0);
    expect(after.body.meta.unreadCount).toBe(0);
  });
});

afterAll(() => eventBus.clear());
