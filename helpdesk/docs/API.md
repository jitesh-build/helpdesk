# API Reference

Base URL: `http://localhost:5000/api` &nbsp;|&nbsp; All bodies are JSON &nbsp;|&nbsp; Auth: `Authorization: Bearer <token>`

## Response format

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }

// error
{ "success": false, "error": { "message": "Validation failed", "code": "VALIDATION_ERROR",
  "details": [ { "field": "title", "message": "Title must be at least 3 characters" } ] } }
```

| Status | Meaning |
|---|---|
| 400 | validation error / malformed id / forbidden field in body |
| 401 | missing, invalid or expired token; bad credentials |
| 403 | authenticated but wrong role (admin-only route) |
| 404 | not found **or not yours** (ownership is never disclosed) |
| 409 | business rule conflict (duplicate email, editing a non-open ticket, commenting on a closed ticket) |
| 429 | rate limited |

Enums: `status` = open, in_progress, resolved, closed &nbsp;|&nbsp; `priority` = low, medium, high, urgent &nbsp;|&nbsp;
`category` = general, technical, bug, billing, account, feature_request

---

## Auth

| Method | Path | Access | Body |
|---|---|---|---|
| POST | `/auth/register` | public | `name`, `email`, `password` (8-72 chars, letter + number). Role is always `user`. |
| POST | `/auth/login` | public | `email`, `password` |
| GET | `/auth/me` | any | - |

`register` / `login` -> `201/200` `{ data: { user, token } }`

## Tickets

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/tickets` | any | Create. Body: `title` (3-150), `description` (10-5000), `category?`, `priority?` |
| GET | `/tickets` | any | List. **Users: own tickets only. Admins: all.** |
| GET | `/tickets/:id` | owner / admin | Details (populated requester + assignee) |
| PATCH | `/tickets/:id` | owner / admin | Role-dependent update, see below |
| DELETE | `/tickets/:id` | owner (open only) / admin | `204`. Also removes the ticket's comments and notifications |

**List query params:** `page` (1), `limit` (10, max 100), `status`, `priority`, `category`, `search` (title/description, case-insensitive),
`sort` = createdAt | updatedAt | priority | status, `order` = asc | desc. Admin only: `createdBy=<userId>`, `assignedTo=<adminId>|unassigned`.

**PATCH as user (owner):** `title`, `description`, `category`. Only while status is `open`, otherwise `409`. Sending any other key (e.g. `status`) -> `400`.

**PATCH as admin:** `status`, `priority`, `category`, `assignedTo` (admin id or `null`). Sending other keys -> `400`.

## Comments

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/tickets/:id/comments` | owner / admin | Chronological. Query: `page`, `limit` (max 200) |
| POST | `/tickets/:id/comments` | owner / admin | Body: `body` (1-2000). `409` if the ticket is closed |

## Activity (audit log written by event handlers)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/tickets/:id/activity` | owner / admin | Timeline for a ticket, newest first |
| GET | `/admin/activity` | admin | Global feed. Query: `type` (e.g. `ticket.resolved`), `ticket`, `page`, `limit` |

## Notifications

| Method | Path | Description |
|---|---|---|
| GET | `/notifications` | Own notifications. Query: `unread=true`, `page`, `limit`. `meta.unreadCount` included |
| PATCH | `/notifications/:id/read` | Mark one read (404 if not yours) |
| PATCH | `/notifications/read-all` | Mark all read -> `{ updated: n }` |

## Stats and admin

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/stats` | any (role-scoped) | `total`, `byStatus`, `byPriority`, `byCategory`, `createdLast7Days`, `avgResolutionHours`, `unassigned` (admin) |
| GET | `/admin/users` | admin | Users list. Query: `role`, `search`, `page`, `limit` |
| GET | `/health` | public | Liveness check |

## Example

```bash
TOKEN=$(curl -s localhost:5000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"user@helpdesk.com","password":"User@12345"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.token')

curl -s localhost:5000/api/tickets -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"VPN not connecting","description":"Timeout after entering my credentials","priority":"high"}'
```