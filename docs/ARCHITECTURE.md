# Architecture and decisions

## ADR 001 — Modular monolith and shared contracts

Express modules separate transport, validation and persistence from business operations. A workspace package owns discriminated landing section contracts, form definitions and validation. React renders the exact same landing and form components in editor and public routes. This limits preview drift.

The same phone schema validates organization signup/profile, event/landing contacts and dynamic phone answers on both client and API: 7–15 digits, a leading optional plus, spaces/parentheses/hyphens, and at most 25 trimmed characters. Contact phones may be empty; organization phones are required. This is syntax validation, not ownership verification.

Email collection is mandatory because confirmations, retries and event/email uniqueness depend on it. Its type/required state cannot change, while its label/help can. Full name is optional/removable/restorable and relabelable; its stable `fullName` ID remains short text to preserve ticket and participant-name semantics. Missing names display “Attendee”, without substituting a private email. Other field types/options remain customizable; historical answer snapshots retain the labels/types submitted at registration.

### Language amendment — 9 December 2026

The user explicitly requested JavaScript instead of TypeScript after clarification that the PDF leaves the language open. All source, scripts, tests and configuration use JavaScript/JSX. Zod owns runtime request and business validation; ESLint, Node syntax checks, integration tests, browser tests and Vite builds replace the earlier TypeScript check. The original foundation commit accurately records the initial approach; later commits reflect the requested change.

## ADR 002 — Organizations are the authentication principal

An organization owns a session and its resources; team membership is outside this brief. Access JWTs last 15 minutes, are kept in JavaScript memory, and are bound to a live server-side session. Refresh secrets are random, hashed in MongoDB, rotated on use, and stored only in HttpOnly cookies. Reuse revokes that session. A matching double-submit CSRF cookie/header and exact Origin check protect cookie-authenticated writes. Same-origin proxying is the recommended hosting topology.

## ADR 003 — Capacity and historical integrity

Events store overall capacity and allocation count, plus bounded page/form configuration. Ticket categories and registrations are referenced collections. Registration claims the event and category conditionally, creates a participant and email outbox row in a single replica-set transaction. Unique event/email and event/idempotency-key indexes prevent duplicates and make retries safe. Transactions are sequential and retried by the MongoDB driver on write conflicts. Every event edit writes the same event record, serializing capacity/publication changes with allocation. Registration stores immutable event/title/category and field label/type/value snapshots.

## ADR 004 — Explicit publication and registration states

Publication (draft/published/unpublished/cancelled) and registration switch (open/closed), windows, event end and capacities are separate. Publishing validates essential event data, mandatory email collection, at least one available category, a hero and registration section. Private draft previews use tenant-authenticated endpoints. Deletion is allowed only without registrations; cancellation preserves participants.

## ADR 005 — Delivery outbox

Registration commits before email. SMTP failures update an outbox and do not roll back a seat. An explicit retry command or authorized participant action retries delivery. A unique QR verification token permits read-only ticket validation without exposing participant contact details. No payment provider is used.

## ADR 006 — Visual system

Warm white workspace, ink text, muted slate supporting text, indigo brand accent, thin neutral borders and restrained 8–12px corner radii. System sans type, 16px body, 14px labels, compact 28–32px page titles. Flat, legible tables and generous editor canvas. Conference template uses a dark editorial hero; gathering template uses a light centered layout. On narrow screens editor panes become tabs and navigation becomes a menu.

## Data model

```mermaid
erDiagram
  Organization ||--o{ Session : authenticates
  Organization ||--o{ Event : owns
  Event ||--o{ TicketCategory : offers
  Event ||--o{ Registration : receives
  TicketCategory ||--o{ Registration : allocates
  Registration ||--|| EmailDelivery : queues
  Organization ||--o{ MediaAsset : uploads
  Organization ||--o{ RegistrationFile : stores
  Event ||--o{ RegistrationFile : receives
  Registration ||--o{ RegistrationFile : claims
  Admin ||--o{ AdminSession : authenticates
  Admin ||--o{ AuditLog : records
```

Event embeds bounded `landing` and `form` configs, versioned through an integer revision for optimistic edit conflict detection. Participant lists remain separate and paginated. Public projections exclude organization login details, secrets, moderation reasons and configuration of unpublished events.

## ADR 007 - Separate platform trust boundary

Platform administrators are separate principals, not organizations with a client-provided role. AdminSession uses another collection, refresh-cookie path and JWT audience. Owner/moderator/auditor permissions are resolved from the active Admin record on every protected request, so disabling or downgrading an account affects existing access tokens immediately. No public admin creation endpoint exists. A guarded CLI creates the initial account; demo passwords are generated into ignored local files.

Read operations intentionally cross tenants only behind authenticateAdmin. Owner-only organization suspension revokes organizer sessions. Public reads, uploads, logins, refresh and booking all honor suspension. Each registration transaction writes an organization fence, serializing registration with suspension. Event takedown is independent of organizer publication state and writes the same event/revision used by registration. Restoring moderation preserves that publication state. Moderator/owner changes require a reason and insert an AuditLog row in the same transaction. The API has no audit update/delete route. This is application-level audit integrity, not an externally immutable audit service.

## ADR 008 - Private dynamic registration files

RegistrationFile stores owner/event/field, a hashed opaque reference, hashed browser-upload session, random storage key, sanitized name, MIME, byte count, expiry and optional registration reference. The browser never submits a URL as a file answer. The server checks the stored field definition and validates the opaque reference against all ownership attributes inside the registration transaction. Snapshots retain file identity/name/type/size; organizers download through a tenant-scoped endpoint rather than a public mount.

PDF/JPEG/PNG/WebP are supported with a field-specific 1-5 MB bound. MIME declaration and magic signatures must agree; active PDF directives are conservatively rejected. These checks are not malware scanning. Files download as attachments with no-store, nosniff and a restrictive CSP. Local storage is outside the web root, with random 256-bit keys and exclusive file creation. UPLOAD_DIRECTORY resolves relative to the repository root, independent of startup working directory.

A transaction reserves workspace bytes and creates upload metadata. Failed writes remove the staged filesystem object. Unclaimed references expire after two hours. Before unlinking, cleanup atomically marks an expired/unclaimed database row as deleting; an in-flight registration touching that row conflicts and retries. Claimed files are retained. Cleanup then deletes metadata and releases quota in a transaction. A filesystem failure leaves metadata for retry. The API schedules cleanup every 15 minutes; a CLI is available for maintenance. The local implementation assumes one shared filesystem; multi-node object storage, malware scanning and retention/deletion policy need deployment-specific decisions.

## ADR 009 - Query and database review

Event/form configuration remains bounded and embedded because editors save one event revision at a time. Registrations, tickets, files, sessions and delivery records remain separate collections; an event document does not grow with participant count. Field IDs are stable, and historical answers do not depend on a later form edit. The organization schema keeps authentication secrets and upload accounting out of default projections.

Registration indexes cover unique event/email, unique event/idempotency and private QR token lookup. Tenant/event/date/ID indexes support stable participant pages, with a ticket-filter variant and name-sort variant. Tenant/date indexes support dashboard activity. Sessions have expiry TTL indexes and hashed-refresh/replay lookup indexes. File expiry is a normal index, not a TTL deletion: filesystem cleanup must occur before metadata removal. New index definitions include pagination tie-breaker IDs. Existing indexes are retained automatically; no destructive syncIndexes or production index drop is run.

List queries enforce bounded page sizes and strict supported keys. Search is escaped literal matching, scoped to the tenant; it can scan within that tenant and is not presented as a scalable full-text service. CSV uses a cursor and backpressure, includes all filtered rows and protects formula-like cells. The read-only database audit uses a consistent snapshot for counts/reference checks and records a real query plan. Current local evidence is in database-audit.json; no production load claim follows from it.

## ADR 010 - Session restoration and screen refinement

The session check and refresh rotation share a browser lock, including initial page restoration. This avoids checking an old cookie while another tab rotates it. StrictMode mounts share one restoration promise. Organizer and administrator locks/tokens remain separate. This is exercised by concurrent-tab reload browser tests.

The visual review removed duplicate event titles and repeated promotional copy, replaced a dashboard promotion with actual past events, standardized event editor headings, corrected organization/event breadcrumb classification, contained participant table overflow and refined status/toast/preview contrast. Gallery images use descriptions, lazy thumbnails and a keyboard-dismissible lightbox. Promotional videos are external links with explicit visitor activation. New admin navigation adapts to two-column links on narrow screens; tables scroll inside their container. Screen evidence is recorded in ui-review.json; automated axe checks are not a screen-reader certification.

Ticket snapshots retain the event display timezone alongside the start timestamp. Legacy tickets fall back to the stored event timezone. Public ticket views report unavailable for suspended organizations or moderated events, retain historical details and avoid displaying a successful confirmation notice. Cancellation remains a separate state. Internal registration IDs are excluded from the public ticket projection.

## Public image storage

The existing MediaAsset record now identifies local or Cloudinary storage, MIME type and byte size. `MEDIA_PROVIDER=auto` chooses Cloudinary with complete credentials and local storage otherwise; explicit provider selection is available. Cloudinary errors never cause a silent provider switch. Existing Cloudinary URLs/records remain valid.

Authenticated, tenant-owned uploads accept matching JPEG/PNG/WebP MIME signatures up to 5 MB and the existing 500-image workspace limit. Local files use exclusive writes, random 256-bit names and a directory outside the web root. Metadata failures remove the staged file. `MEDIA_DIRECTORY` resolves from the repository root independently of the startup working directory. Public reads look up a strictly formatted opaque ID in metadata and return a fixed raster content type with nosniff; missing metadata/files return 404. No directory is mounted, no user-supplied filename is used, and no public write/delete route exists.

Artwork is intended for publication and is public independently of event publication/moderation state; it must never hold private participant documents. Those retain their separate session-bound, tenant-protected registration-file flow. Uploaded artwork paths are the only allowed relative image URLs; video links remain HTTPS-only. Serve `/api` on the frontend origin and persist both media files and MongoDB metadata. Local files retain original bytes without resizing or antivirus scanning. Horizontal hosting needs a shared persistent filesystem or Cloudinary; unused artwork is not automatically deleted.
