# API contracts

Base path `/api/v1`. JSON success: `{ "data": ... }`. Failure: `{ "error": { "code", "message", "requestId", "issues"? } }`. Dates in configuration are UTC ISO strings; absent draft dates are empty strings. Resource IDs are MongoDB ObjectIds. All private resources derive the tenant from a verified access JWT and live session; resource IDs never grant ownership.

Interactive route inventory: `/api/docs`. Machine-readable document: `/api/v1/openapi.json`. Shared Zod contracts in `packages/shared/src/index.js` are the authoritative full configuration schemas.

## Session protocol

1. `GET /auth/csrf` with cookies enabled → `{ csrfToken }` and readable CSRF cookie.
2. All writes send `Origin` matching `WEB_URL` and `x-csrf-token` matching that cookie. Development also accepts the equivalent `localhost`/`127.0.0.1` origin with the same protocol and port; production accepts only the configured origin.
3. `POST /auth/signup` with `{ name, email, phone, password, logo?, description? }` or `POST /auth/login` with `{ email, password }` → `{ accessToken, organization }` and HttpOnly refresh cookie.
4. Private requests send `Authorization: Bearer <accessToken>`.
5. `POST /auth/refresh` rotates the refresh cookie and returns a new access token. Reusing an old refresh token revokes that session.
6. `POST /auth/logout` revokes the session and clears the cookie; old access tokens stop working.

Password minimum 10 characters, maximum 72 UTF-8 bytes due to bcrypt. Refresh lifetime 30 days; access lifetime 15 minutes. No password-reset or email-ownership verification workflow is implemented.

## Private resources

| Endpoint                                       | Input / output                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /auth/me`                                 | Current organization, excluding password hash                                              |
| `PUT /organizations/me`                        | `{ name, phone, logo, description }`; login email is immutable                             |
| `GET /dashboard`                               | Database counts, 30-day UTC trend, recent participants and upcoming events                 |
| `GET /events`                                  | `page`, `pageSize` (1–100), `search`, `status` → paginated events, excludes editor payload |
| `POST /events`                                 | EventInput → draft event                                                                   |
| `GET /events/:eventId`                         | `{ event, tickets }`; also serves authenticated preview                                    |
| `PUT /events/:eventId`                         | `{ revision, input: EventInput }`; stale revision returns 409                              |
| `POST /events/:eventId/actions`                | `{ action: publish                                                                         | unpublish | open | close | cancel }` |
| `DELETE /events/:eventId`                      | Only events without registrations                                                          |
| `GET /events/:eventId/analytics`               | Counts, ticket breakdown and 30-day UTC trend                                              |
| `POST /events/:eventId/tickets`                | `{ name, description?, capacity }`; at most 30 categories                                  |
| `PUT /events/:eventId/tickets/:ticketId`       | Same payload; capacity cannot go below allocated seats                                     |
| `DELETE /events/:eventId/tickets/:ticketId`    | Only unused categories; published event retains at least one                               |
| `GET /events/:eventId/participants`            | `page`, `pageSize`, `search`, `ticketId`, `from`, `to`, `sort` (newest/oldest/name)        |
| `GET /events/:eventId/participants/export`     | Same filters; streams all matching participants to CSV, independent of current page        |
| `POST /events/:eventId/participants/:id/email` | Retry failed delivery, at most once a minute                                               |
| `POST /media`                                  | Multipart `file`; JPEG/PNG/WebP, 5 MB, validated MIME and signatures; requires Cloudinary  |

Pagination result: `{ items, pagination: { page, pageSize, total, totalPages, hasNext, hasPrevious } }`. Search is case-insensitive escaped literal matching. Participant date filters are inclusive UTC calendar days. Event sorting is newest creation first. Participant secondary ID sort stabilizes pagination.

## Public resources

`GET /public/events/:slug` → `{ event, tickets }`. Draft/unpublished and never-published cancelled events return 404. Previously published cancelled events show a cancellation notice. Login identity is excluded. Availability is refreshed by the web client every 30 seconds; submission always revalidates on the server.

`POST /public/events/:slug/registrations`:

```json
{
  "ticketId": "<ticket ObjectId>",
  "idempotencyKey": "<UUID generated once per attempt>",
  "answers": { "fullName": "Alex Rivera", "email": "alex@example.com" }
}
```

Answers must match the actual stored form; unknown fields are rejected. A required full name and email are fixed identity fields. Checkbox answers are arrays, numeric answers are validated/coerced, and optional empty values are omitted. The configured options, required constraints and min/max rules are enforced server-side.

Success returns 201 with registration ID, event/ticket names, a secret QR token and actual email status. Replaying the same key with identical payload returns the same registration with 200, even if the event has since closed. Reusing a key with changed payload returns 409. One normalized email per event; the same email may attend different events. Ticket and event capacity writes, snapshot insertion and outbox insertion share one transaction. Delivery follows commit.

`GET /public/tickets/:token` displays a ticket using a 256-bit bearer secret. Response contains guest name and immutable event/ticket details, no email or phone. `/qr` renders its QR SVG; `/download` downloads a complete SVG ticket. These endpoints are no-store. Treat the token as private. The QR displays the ticket; it does not implement staff check-in or prevent ticket sharing.

SMTP `sent` means the server accepted the message; it cannot establish inbox arrival. A failed delivery leaves the seat reserved and is retryable. `npm run email:retry` processes at most 100 pending/failed messages with fewer than ten attempts per invocation. Use a scheduled job for unattended retry in hosting. Cancellation does not automatically send participant notifications.
