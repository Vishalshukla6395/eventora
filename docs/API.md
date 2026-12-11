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

| Endpoint                                       | Input / output                                                                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /auth/me`                                 | Current organization, excluding password hash                                                   |
| `PUT /organizations/me`                        | `{ name, phone, logo, description }`; login email is immutable                                  |
| `GET /dashboard`                               | Database counts, 30-day UTC trend, recent participants and upcoming/past events                 |
| `GET /events`                                  | `page`, `pageSize` (1–100), `search`, `status` → paginated events, excludes editor payload      |
| `POST /events`                                 | EventInput → draft event                                                                        |
| `GET /events/:eventId`                         | `{ event, tickets }`; also serves authenticated preview                                         |
| `PUT /events/:eventId`                         | `{ revision, input: EventInput }`; stale revision returns 409                                   |
| `POST /events/:eventId/actions`                | `{ action: publish / unpublish / open / close / cancel }`                                       |
| `DELETE /events/:eventId`                      | Only events without registrations                                                               |
| `GET /events/:eventId/analytics`               | Counts, ticket breakdown and 30-day UTC trend                                                   |
| `POST /events/:eventId/tickets`                | `{ name, description?, capacity }`; at most 30 categories                                       |
| `PUT /events/:eventId/tickets/:ticketId`       | Same payload; capacity cannot go below allocated seats                                          |
| `DELETE /events/:eventId/tickets/:ticketId`    | Only unused categories; published event retains at least one                                    |
| `GET /events/:eventId/participants`            | `page`, `pageSize`, `search`, `ticketId`, `from`, `to`, `sort` (newest/oldest/name)             |
| `GET /events/:eventId/participants/export`     | Same filters; streams all matching participants to CSV, independent of current page             |
| `POST /events/:eventId/participants/:id/email` | Retry failed delivery, at most once a minute                                                    |
| `POST /media`                                  | Authenticated multipart `file`; JPEG/PNG/WebP, 5 MB, MIME/signature checks; local or Cloudinary |
| `GET /media/assets/:id`                        | Public local artwork bytes by opaque 64-hex ID; no directory listing or arbitrary paths         |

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

Answers must match the actual stored form; unknown fields are rejected. Email stays required and email-typed for confirmation and event/email uniqueness. Full name can be optional or removed; if present its identity type is short text, and missing names display as “Attendee”. Labels/help remain editable and historical snapshots are preserved. Checkbox answers are arrays, numeric answers are validated/coerced, and optional empty values are omitted. The configured options, required constraints and min/max rules are enforced server-side.

Organization signup/profile, event/landing contacts and dynamic phone fields use the same shared format: 7–15 digits, optional leading `+`, spaces, parentheses and hyphens, at most 25 characters after trimming. Organization phones are required; event/landing contact phones accept an empty string. Invalid values return 422.

`MEDIA_PROVIDER=auto` selects Cloudinary only with complete credentials, otherwise local storage; explicit `local` and `cloudinary` are supported. Local image URLs are stable same-origin `/api/v1/media/assets/:id` paths and persist with MongoDB metadata and the media directory. Unknown/missing files return 404. Artwork is public; participant attachments never use this route. Relative image paths are limited to this exact opaque asset format; promotional video links still require HTTPS.

Success returns 201 with registration ID, event/ticket names, a secret QR token and actual email status. Replaying the same key with identical payload returns the same registration with 200, even if the event has since closed. Reusing a key with changed payload returns 409. One normalized email per event; the same email may attend different events. Ticket and event capacity writes, snapshot insertion and outbox insertion share one transaction. Delivery follows commit.

`GET /public/tickets/:token` displays a ticket using a 256-bit bearer secret. Response contains guest name and immutable event/ticket details, no email or phone. `/qr` renders its QR SVG; `/download` downloads a complete SVG ticket. These endpoints are no-store. Treat the token as private. The QR displays the ticket; it does not implement staff check-in or prevent ticket sharing.

SMTP `sent` means the server accepted the message; it cannot establish inbox arrival. A failed delivery leaves the seat reserved and is retryable. `npm run email:retry` processes at most 100 pending/failed messages with fewer than ten attempts per invocation. Use a scheduled job for unattended retry in hosting. Cancellation does not automatically send participant notifications.

## Administrator boundary

All `/admin/*` routes use a **different JWT audience and session collection** from organizer endpoints. Initialize CSRF through `/auth/csrf` and send the same Origin/cookie/header protection on every write. Admin refresh cookies are HttpOnly, SameSite=Strict and scoped to `/api/v1/admin`. Organizer access tokens are rejected by admin routes and vice versa.

| Endpoint                                | Contract / permission                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /admin/auth/session`               | Boolean active refresh session; no rotation                                                |
| `POST /admin/auth/login`                | `{ email, password }` returns admin identity, role, access JWT and distinct refresh cookie |
| `POST /admin/auth/refresh`              | Rotate admin refresh; 8-hour absolute session, 10-minute access JWT                        |
| `POST /admin/auth/logout`               | Revoke admin session and cookie                                                            |
| `GET /admin/me`                         | Current active admin; password excluded                                                    |
| `GET /admin/overview`                   | Platform organization/event/registration and moderation counts; all admin roles            |
| `GET /admin/organizations`              | `page`, `pageSize`, `search`, `status` (all/active/suspended); all admin roles             |
| `GET /admin/events`                     | `page`, `pageSize`, `search`, `moderationStatus` (all/clear/taken_down); all roles         |
| `GET /admin/audit`                      | Paginated decisions; all roles; no update/delete endpoints                                 |
| `PATCH /admin/organizations/:id/status` | Owner only; `{ status: active or suspended, reason }`                                      |
| `PATCH /admin/events/:id/moderation`    | Owner/moderator; `{ status: clear or taken_down, reason }`                                 |

Reasons must contain 10-1000 trimmed characters. Status changes and audit rows share a transaction. Suspension revokes organization sessions and conflicts with in-flight registration via an organization write fence. Takedown increments event revision and blocks public reads, uploads, registration and organizer republishing. Clearing moderation preserves the organizer's publication state. Restoration never silently recreates revoked sessions. Admin roles/activation are checked from the database on every protected request.

## File upload protocol

1. Configure a `file` field with `acceptedTypes` (subset of application/pdf, image/jpeg, image/png, image/webp), `maxFileSizeMB` (integer 1-5) and `required`.
2. `POST /public/events/:slug/files/:fieldId` with multipart `file`, valid Origin and CSRF. Only available published events/fields accept uploads. The response is `{ token, name, bytes, mime }`; an HttpOnly upload-session cookie binds the reference to this browser.
3. Submit that opaque 64-hex token as the answer for the field. URLs and fabricated, expired, already-claimed, foreign-field/event/browser references fail validation. Registration atomically claims attachments with seat allocation; an identical idempotent retry returns the original result.
4. Organizer participant details expose a historical file snapshot `{ fileId, name, mime, bytes }`. `GET /events/:eventId/participants/:participantId/files/:fileId` requires the owning organization and returns an attachment, never a public storage URL.

Unclaimed references expire after two hours. Server cleanup runs every 15 minutes; `npm run uploads:cleanup` runs it explicitly. Per-IP limits, one file/request, a 5 MB parser cap, field-specific limits, a session upload cap and atomic workspace byte quotas bound storage. A failed/rejected registration consumes no seat and does not claim the file. Expired cleanup uses a database claim to avoid deleting an attachment that a registration is concurrently claiming. Shared definitions cap gallery images at 12 and require image descriptions; promotional video URLs require HTTPS. List-query objects are strict: unsupported keys/objects and oversized page sizes return 422.

Public tickets include the event display timezone and a status of confirmed, cancelled or unavailable. Unavailable covers organization suspension and event takedown; historical ticket details remain accessible to the bearer. Private MongoDB registration identifiers, contact details and moderation reasons are excluded.
