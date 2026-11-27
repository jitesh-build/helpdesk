# Database Design (MongoDB / Mongoose)

## Entity relationships

```mermaid
erDiagram
    USER ||--o{ TICKET : "creates (createdBy)"
    USER ||--o{ TICKET : "is assigned (assignedTo, admins)"
    TICKET ||--o{ COMMENT : has
    USER ||--o{ COMMENT : writes
    TICKET ||--o{ ACTIVITY_LOG : "audit trail"
    USER ||--o{ ACTIVITY_LOG : "acts (actor)"
    USER ||--o{ NOTIFICATION : "receives (recipient)"
    TICKET ||--o{ NOTIFICATION : about
```

## Collections

### users
| Field | Type | Notes |
|---|---|---|
| name | String | 2-80 |
| email | String | **unique**, lowercased |
| password | String | bcrypt hash, `select:false` |
| role | `user` \| `admin` | indexed, default `user` |
| createdAt / updatedAt | Date | timestamps |

### tickets
| Field | Type | Notes |
|---|---|---|
| title, description | String | 3-150 / 10-5000 |
| category | enum | default `general` |
| priority | enum | `low`..`urgent`, default `medium` |
| priorityWeight | Number | 1-4, derived from priority; exists only so sorting by priority is correct |
| status | enum | `open` -> `in_progress` -> `resolved` -> `closed` (any transition allowed for admins) |
| createdBy | ObjectId -> users | the owner |
| assignedTo | ObjectId -> users \| null | must be an admin |
| commentsCount | Number | maintained with `$inc` when a comment is added |
| resolvedAt / closedAt | Date \| null | set/cleared on status changes; used for the average resolution time |

**Indexes**
- `{ createdBy: 1, createdAt: -1 }` - "my tickets", newest first (most common user query)
- `{ status: 1, priority: 1, createdAt: -1 }` - admin filtering by status / priority
- `{ assignedTo: 1, status: 1 }` - assignee queue and the "unassigned" counter

### comments
| Field | Type | Notes |
|---|---|---|
| ticket | ObjectId -> tickets | |
| author | ObjectId -> users | |
| authorRole | `user` \| `admin` | snapshot so staff replies can be highlighted |
| body | String | 1-2000 |

**Index:** `{ ticket: 1, createdAt: 1 }` - the thread view.

### activitylogs (audit trail, append-only)
| Field | Type | Notes |
|---|---|---|
| ticket | ObjectId | not populated; survives ticket deletion |
| ticketTitle | String | snapshot, so the log stays readable after deletion |
| actor / actorName / actorRole | ObjectId / String / enum | who did it |
| type | enum | `ticket.created`, `ticket.updated`, `ticket.status_changed`, `ticket.comment_added`, `ticket.resolved`, `ticket.deleted` |
| message | String | human readable summary |
| metadata | Mixed | event data, e.g. `{ from: "open", to: "resolved" }` or `{ changes: { priority: { from, to } } }` |
| createdAt | Date | |

**Indexes:** `{ ticket: 1, createdAt: -1 }`, `{ type: 1, createdAt: -1 }`, `{ createdAt: -1 }`.

### notifications
| Field | Type | Notes |
|---|---|---|
| recipient | ObjectId -> users | |
| ticket | ObjectId -> tickets | used for deep linking |
| type | event type | |
| message | String | |
| read | Boolean | default false |

**Indexes:** `{ recipient: 1, read: 1, createdAt: -1 }` (inbox + unread counter), `{ ticket: 1 }` (cleanup on delete).

## Design decisions

- **References, not embedding, for comments.** Threads can grow without bound and are read separately from the ticket; embedding would risk the 16 MB document limit and make pagination awkward.
- **Denormalised counters and snapshots** (`commentsCount`, `authorRole`, `ticketTitle`, `actorName`) trade a little redundancy for cheap list views and an audit log that stays meaningful after data changes.
- **Activity log is separate from tickets** so history is append-only, can be queried globally by admins, and is retained when a ticket is deleted.
- **Ownership is a single field** (`createdBy`); every user-facing query is scoped by it in the service layer.
- **Why not PostgreSQL?** Equally valid for this domain (the data is relational). MongoDB was chosen for flexible event metadata and fast iteration; the service layer isolates the database so a port would touch models and services only.
- **Scaling ideas:** TTL index on read notifications, Atlas Search / text index for search, cursor pagination for very large lists.