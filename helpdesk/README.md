# Helpdesk - Support Ticket Management System

A mini helpdesk where users raise support tickets and administrators triage and resolve them.
Built with **Node.js + Express + MongoDB (Mongoose)** and a **React (Vite)** frontend.

- JWT authentication with two roles: `user` and `admin`
- Ticket CRUD with ownership rules, comments, filtering, search, sorting and pagination
- **Event-driven workflow**: every important action publishes a domain event that produces an audit-log entry and in-app (optionally email) notifications
- Role-scoped dashboard with ticket statistics
- Automated tests (Jest + Supertest), Docker support, Postman collection

---

## Technologies used

| Layer | Technology |
|---|---|
| Runtime / framework | Node.js 22, Express 4 (JavaScript) |
| Database | MongoDB with Mongoose 8 |
| Authentication | JSON Web Tokens (`jsonwebtoken`), password hashing with `bcryptjs` |
| Validation | `zod` |
| Security | `helmet`, `cors`, `express-rate-limit` |
| Email (optional) | `nodemailer` |
| Frontend | React 18, Vite, React Router 6, Axios |
| Testing | Jest, Supertest, `mongodb-memory-server` |
| DevOps | Docker, Docker Compose, Render blueprint |

---

## 1. What you need installed

| Requirement | Version | Notes |
|---|---|---|
| Node.js | 18 or newer (22 recommended) | includes npm |
| MongoDB | 6 or newer | local install **or** a free MongoDB Atlas cluster **or** Docker |
| Docker + Docker Compose | optional | only for the one-command setup |
| Postman | optional | to try the API with the included collection |

---

## 2. Quick start (local, no Docker)

```bash
# 1) Backend
cd backend
cp .env.example .env          # edit MONGODB_URI / JWT_SECRET if needed
npm install
npm run seed                  # creates the admin + a demo user + sample tickets
npm run dev                   # API on http://localhost:5000

# 2) Frontend (new terminal)
cd frontend
npm install
npm run dev                   # UI on http://localhost:5173 (proxies /api to :5000)
```

Open http://localhost:5173 and sign in:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@helpdesk.com` | `Admin@12345` |
| User | `user@helpdesk.com` | `User@12345` |

(Or register a new account - self-registered accounts are always role `user`.)

### Quick start with Docker (app + MongoDB)

```bash
cp .env.example .env          # then set JWT_SECRET (32+ chars)
docker compose up --build
docker compose exec backend npm run seed
```

UI: http://localhost:8080  -  API: http://localhost:5000/api/health

### Running the tests

```bash
cd backend
npm test
```

Tests use `mongodb-memory-server`, so **no MongoDB installation is needed**. The first run downloads a MongoDB binary (needs internet, ~100 MB, cached afterwards).

---

## 3. Environment variables (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGODB_URI` | prod: yes | `mongodb://127.0.0.1:27017/helpdesk` | Mongo connection string |
| `JWT_SECRET` | prod: yes (>=32 chars) | dev placeholder | Secret used to sign tokens |
| `JWT_EXPIRES_IN` | no | `1d` | Token lifetime |
| `PORT` | no | `5000` | API port |
| `CORS_ORIGIN` | no | `http://localhost:5173` | Comma-separated allowed browser origins |
| `BCRYPT_ROUNDS` | no | `12` | Password hashing cost |
| `SEED_ADMIN_*` | no | see `.env.example` | Admin created by `npm run seed` |
| `SMTP_*`, `MAIL_FROM` | no | empty | Set `SMTP_HOST` to enable email notifications |

Frontend: `VITE_API_URL` (optional) - only needed when the UI is hosted on a different origin than the API.

---

## 4. Project structure

```
helpdesk/
├── backend/
│   ├── src/
│   │   ├── config/         env parsing + DB connection
│   │   ├── models/         User, Ticket, Comment, ActivityLog, Notification
│   │   ├── validators/     zod schemas (single source of input validation)
│   │   ├── middleware/     authenticate / authorize, validate, error handler
│   │   ├── routes/         URL -> middleware -> controller wiring
│   │   ├── controllers/    thin HTTP adapters (no business logic)
│   │   ├── services/       business rules + access control
│   │   ├── events/         event bus + handlers (activity log, notifications)
│   │   ├── seed/           demo data
│   │   ├── app.js          Express app (exported for tests)
│   │   └── server.js       process entry point
│   └── tests/              auth, tickets, comments, events
├── frontend/               React + Vite (pages, components, auth context)
├── docs/                   API.md, DATABASE.md, DEPLOYMENT.md
├── postman/                Postman collection
├── docker-compose.yml
└── render.yaml             one-click Render blueprint
```

Layering: **route -> validate -> controller -> service -> model**. Controllers only translate HTTP;
all rules (who may see/edit what) live in services so they cannot be bypassed by a new route.

---

## 5. Features and rules

**Users** can register/login, create tickets, list their own tickets (filter/search/sort/paginate), view a ticket with
comments and activity timeline, edit title/description/category and delete **only while the ticket is `open`**, and comment on their own tickets.

**Admins** can list all tickets, filter by status/priority/category/assignee, change status, priority and assignee, comment on any ticket,
delete any ticket, view a global activity feed and dashboard statistics.

| Rule | Enforcement |
|---|---|
| Role comes from the DB, never from the client | `role` is not accepted by the register schema |
| Users only see their own tickets | query is hard-scoped by `createdBy` in the service |
| Someone else's ticket -> **404**, not 403 | does not leak which ids exist |
| Users cannot change status/priority | strict schema rejects those keys with 400 |
| Admins manage workflow only (status, priority, category, assignee) | strict admin schema |
| Assignee must be an admin | checked in the service |
| Closed tickets reject new comments | 409 |

---

## 6. Event handling and action management

Domain events are published by the services; handlers react independently.

| Event | Published when | Actions |
|---|---|---|
| `ticket.created` | a ticket is submitted | activity log; notify **all admins** |
| `ticket.updated` | details change (title, description, category, priority, assignee) | activity log; notify the *other party* |
| `ticket.status_changed` | an admin changes status | activity log; notify owner |
| `ticket.comment_added` | user or admin comments | activity log; notify the *other party* |
| `ticket.resolved` | status becomes `resolved` | activity log; notify owner (replaces the status notification so there is no duplicate) |
| `ticket.deleted` | a ticket is deleted | activity log (kept for audit); notify owner if an admin deleted it |

"The other party": if the owner acts, the assigned admin is notified (or all admins when unassigned); if an admin acts, the owner is notified. Nobody is notified about their own action.

Design points (good to discuss in the interview):

- `events/eventBus.js` is a tiny pub/sub. Services call `publish(type, payload)` and know nothing about consumers.
- Handlers run through `Promise.allSettled`: **a failing handler is logged and never breaks the user's request** (tested).
- No-op updates (nothing actually changed) publish no events.
- Handlers are awaited so the audit log is consistent with the response and tests are deterministic. To scale, swap `publish()` for a push to a durable queue (BullMQ/SQS) - services and handlers stay unchanged.
- Email is just another action: set `SMTP_HOST` and the notification handler also sends mail (best effort).

---

## 7. Security measures

- Passwords hashed with bcrypt; `password` field is `select: false` and stripped from JSON
- JWT (HS256, explicit algorithm, expiry); user re-loaded from DB on every request so deleted users are locked out immediately
- Same error for wrong password and unknown email; rate limiting on login/register
- Input validation with zod on params, query and body; strings only, so `{"$gt": ""}` style NoSQL injection is rejected (tested)
- Search input is regex-escaped; pagination is capped at 100
- `helmet` headers, CORS allow-list, 10 KB body limit, production errors hide internals
- Secrets only via environment; production refuses to boot without a strong `JWT_SECRET`

---

## 8. API documentation

See [`docs/API.md`](docs/API.md) or import [`postman/helpdesk.postman_collection.json`](postman/helpdesk.postman_collection.json)
(run `npm run seed` first; the collection saves tokens and ids automatically).

Database design: [`docs/DATABASE.md`](docs/DATABASE.md). Deployment: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## 9. Implementation decisions and trade-offs

- **MongoDB** - tickets, comments and logs are document shaped, and flexible `metadata` on activity entries suits event payloads.
- **Services layer** - keeps authorization in one place; controllers stay trivial.
- **Separate update schemas per role** instead of silently ignoring forbidden fields, so clients get a clear 400.
- **Denormalised `priorityWeight`** so "sort by priority" is `urgent > high > medium > low` rather than alphabetical.
- **Regex search** (escaped) instead of a text index: supports partial words ("pass" finds "password"). For large datasets switch to a text index or Atlas Search.
- **Activity log survives ticket deletion** (title snapshotted) - audit trails should not vanish.
- **Counters** (`commentsCount`) are stored on the ticket to avoid counting on every list.
- **Not implemented / future work**: refresh tokens + httpOnly cookies, password reset by email, file attachments, WebSocket push (the UI polls notifications every 30 s), a strict status state machine.