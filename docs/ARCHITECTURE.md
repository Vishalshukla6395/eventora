# Architecture and decisions

## ADR 001 — Modular monolith and shared contracts

Express modules separate transport, validation and persistence from business operations. A workspace package owns discriminated landing section contracts, form definitions and validation. React renders the exact same landing and form components in editor and public routes. This limits preview drift.

### Language amendment — 9 December 2026

The user explicitly requested JavaScript instead of TypeScript after clarification that the PDF leaves the language open. All source, scripts, tests and configuration use JavaScript/JSX. Zod owns runtime request and business validation; ESLint, Node syntax checks, integration tests, browser tests and Vite builds replace the earlier TypeScript check. The original foundation commit accurately records the initial approach; later commits reflect the requested change.

## ADR 002 — Organizations are the authentication principal

An organization owns a session and its resources; team membership is outside this brief. Access JWTs last 15 minutes, are kept in JavaScript memory, and are bound to a live server-side session. Refresh secrets are random, hashed in MongoDB, rotated on use, and stored only in HttpOnly cookies. Reuse revokes that session. A matching double-submit CSRF cookie/header and exact Origin check protect cookie-authenticated writes. Same-origin proxying is the recommended hosting topology.

## ADR 003 — Capacity and historical integrity

Events store overall capacity and allocation count, plus bounded page/form configuration. Ticket categories and registrations are referenced collections. Registration claims the event and category conditionally, creates a participant and email outbox row in a single replica-set transaction. Unique event/email and event/idempotency-key indexes prevent duplicates and make retries safe. Transactions are sequential and retried by the MongoDB driver on write conflicts. Every event edit writes the same event record, serializing capacity/publication changes with allocation. Registration stores immutable event/title/category and field label/type/value snapshots.

## ADR 004 — Explicit publication and registration states

Publication (draft/published/unpublished/cancelled) and registration switch (open/closed), windows, event end and capacities are separate. Publishing validates essential event data, identity fields, at least one available category, a hero and registration section. Private draft previews use tenant-authenticated endpoints. Deletion is allowed only without registrations; cancellation preserves participants.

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
```

Event embeds bounded `landing` and `form` configs, versioned through an integer revision for optimistic edit conflict detection. Participant lists remain separate and paginated. Public projections exclude organization contact login details, internal IDs and configuration of unpublished events.
