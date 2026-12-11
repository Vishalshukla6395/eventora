# Eventora

**Thoughtful events. Lasting connections.**

Eventora is a multi-tenant event management and registration platform. Organizations create branded event pages, build registration forms, offer free ticket categories and manage participants from one workspace.

Built with **MongoDB, Express, React and Node.js**, using **JavaScript and JSX** throughout. Shared Zod contracts validate event configuration and participant answers in the browser and API.

![Eventora organizer workspace](docs/screenshots/dashboard.png)

## Feature highlights

- **Visual landing builder:** two templates, ten section types, colors/fonts, shared preview and public rendering, plus pointer and keyboard drag-and-drop.
- **Dynamic forms:** nine core controls and private file uploads, custom options, required fields and min/max validation.
- **Free ticketing:** multiple categories, registration windows, remaining seats and transactional capacity protection.
- **Organizer workspace:** event lifecycle controls, registration analytics, participant search/filters/pagination and CSV export.
- **Platform administration:** separate authentication, owner/moderator/auditor permissions, organization suspension and audited event moderation.
- **Event presentation:** image galleries, promotional video links, confirmation pages and downloadable QR tickets.

## Run locally

Prerequisites: Node.js 24 LTS and npm. A MongoDB **replica set** is required for registration transactions. A standalone MongoDB server cannot execute the registration workflow.

```powershell
npm ci
npm run db:local
```

Keep that terminal open. The local helper downloads a MongoDB binary on first use, starts a **persistent, local development replica set** on port 27017, and creates an ignored `apps/api/.env` with random session and demo secrets if the file does not already exist. Installation skips the dependency's unused MongoDB postinstall download. The helper and tests download their pinned MongoDB 8.0.17 binary when needed; the first download can take several minutes. It uses the dedicated `eventora_demo` database and stores local data under `.local/mongodb`. Do not run it against an occupied MongoDB port.

In another terminal at the repository root:

```powershell
npm run seed
npm run admin:create -- --demo
npm run dev
```

Open the URL printed by Vite (default **http://127.0.0.1:5173**, also accessible as **http://localhost:5173**). Vite reads the API `WEB_URL` port and fails clearly if it is occupied; it does not silently switch to a different origin. Development accepts both loopback hostnames on the configured `WEB_URL` port and protocol. Production accepts only the configured origin. API: http://127.0.0.1:4100/api/v1/health. Interactive API documentation through the same-origin proxy: http://127.0.0.1:5173/api/docs.

### Demo accounts

| Account        | Sign-in route  | Email                 | Generated password        |
| -------------- | -------------- | --------------------- | ------------------------- |
| Organization   | `/login`       | `hello@eventora.demo` | `.local/demo-access.txt`  |
| Platform owner | `/admin/login` | `admin@eventora.demo` | `.local/admin-access.txt` |

The setup commands above create both accounts and write their credentials to ignored local files. Passwords are generated separately on each installation; no working password is published in this repository. Read them locally with `Get-Content .local/demo-access.txt` and `Get-Content .local/admin-access.txt` in PowerShell, or open the files in your editor. Existing administrator credentials are preserved on reruns. Keep the generated environment and credential files together; changing `DEMO_PASSWORD` does not reset an existing seeded account.

Public sample: `/event/design-matters-summit-demo`. The completed clean-checkout audit verified repeat seeding and both generated-account logins. See [verification evidence](docs/VERIFICATION.md).

The seed is idempotent and never sends email. It adds six fictional events and 142 fictional participants in a dedicated demo database. Existing configuration is retained on reruns, while allocation counters are reconciled with actual registrations. Demo participants use undeliverable `.invalid` addresses. The dashboard queries these database records; no metrics or growth figures are fabricated in the UI.

### Use Docker instead

Stop the local helper first. With Docker Desktop running:

```powershell
docker compose up -d --wait
Copy-Item apps/api/.env.example apps/api/.env
```

Set a random `JWT_SECRET` with at least 32 characters, and use `mongodb://127.0.0.1:27017/eventora_demo?replicaSet=rs0`. To seed, set `SEED_DEMO=true` and a unique `DEMO_PASSWORD`. The Compose health check initializes the single-node replica set. Its advertised address is for applications running on the host. This development Compose file is not a production MongoDB configuration.

Mailpit's sandbox inbox is http://127.0.0.1:8025. Set `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, and leave SMTP credentials empty to exercise email delivery locally. Mailpit accepts messages without sending to actual recipients.

### Email and image storage

- **Email:** configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`. With no SMTP server, registration still succeeds and the UI reports that confirmation email is unavailable. Retry from the participant row or run `npm run email:retry`.
- **Images:** uploads work without external credentials. `MEDIA_PROVIDER=auto` uses Cloudinary when all three `CLOUDINARY_*` credentials are present, otherwise local disk. Set `MEDIA_PROVIDER=local` or `cloudinary` to choose explicitly. Local artwork is stored under `MEDIA_DIRECTORY` (default `.local/event-images`, relative to the repository root) with random filenames and MongoDB metadata, and served through `/api/v1/media/assets/:id`. JPEG/PNG/WebP uploads are limited to 5 MB and checked against MIME signatures; SVG is rejected. Cloudinary additionally decodes/resizes images. HTTPS image URLs remain supported. Configured Cloudinary failures are reported rather than silently switching providers.
- Environment reference: [apps/api/.env.example](apps/api/.env.example), [apps/web/.env.example](apps/web/.env.example). Never expose server secrets through a `VITE_` variable.

If the default application ports are occupied, change `PORT` and `WEB_URL` in `apps/api/.env`. For a changed API port, set `API_PROXY_TARGET` in the shell running Vite (for example, `$env:API_PROXY_TARGET="http://127.0.0.1:4102"` in PowerShell). Keep the database helper running and use its generated `MONGODB_URI`; do not substitute a standalone MongoDB connection.

## Product workflow

1. Sign up with organization name, email, phone and password; add a logo/description during signup or profile setup.
2. Create an event with the three-step wizard. Save incomplete details as a draft.
3. Design the landing page: add any of ten section types, edit headings and content, upload images, change template, accent and typography, duplicate/remove/reorder sections. Use drag handles, keyboard dragging, or up/down buttons.
4. Build the form with short/long text, email, phone, number, dropdown, radio, checkbox, date and private file-upload fields. Presets and min/max rules are available. Email remains required for confirmation delivery and duplicate detection; its label/help are editable. Full name can be relabeled, optional, removed or restored through its preset. Its stable identity ID retains a short-text type; when no name is supplied, tickets display “Attendee” without exposing the email address.
5. Add free ticket categories, overall capacity and optional opening/closing dates.
6. Preview the saved page privately, publish and share its human-readable URL.
7. Visitors choose a category and register. A confirmation screen displays the actual email status and a downloadable QR ticket.
8. Search, filter, sort and paginate participants, inspect their submitted answers, and export the complete filtered result to CSV.

Saving is explicit. Unsaved edits prompt before in-app navigation and browser departure. Revision checks reject stale saves. Publication and registration availability are independent. Cancellation retains records; deletion is disallowed once participants exist.

![Visual landing editor](docs/screenshots/landing-builder.png)

![Registration form builder](docs/screenshots/form-builder.png)

![Platform administration overview](docs/screenshots/admin-overview.png)

<details>
<summary>View the complete public event page</summary>

![Public event page](docs/screenshots/public-event.png)

</details>

Screenshots use fictional demonstration data. No private ticket or credential screenshot is included.

## Platform administration

```powershell
npm run admin:create -- --demo
```

Run this only after local demo setup. Open `/admin/login`. The demo email is `admin@eventora.demo`; the generated password is in ignored **`.local/admin-access.txt`**. Existing administrators are not reset on rerun. Organization credentials cannot sign in to administration. For a real environment, supply `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 14 characters and at most 72 UTF-8 bytes), `ADMIN_NAME` and `ADMIN_ROLE` through the environment, then run `npm run admin:create` without `--demo`. There is no public admin signup or role assignment endpoint. Test credentials are generated locally so the repository never contains a working password.

| Role      | Read organizations/events/counts/audit | Activate/suspend organizations | Take down/restore events |
| --------- | -------------------------------------- | ------------------------------ | ------------------------ |
| Owner     | Yes                                    | Yes                            | Yes                      |
| Moderator | Yes                                    | No                             | Yes                      |
| Auditor   | Yes                                    | No                             | No                       |

Admin sessions have a distinct JWT audience, cookie path, hash collection and eight-hour absolute lifetime. Access lasts ten minutes. Live role/active checks prevent stale privilege grants. Suspension revokes organization sessions and hides public events; moderation blocks the public event and booking path while preserving history. Changes require a reason and commit an audit row atomically. The organization must sign in again after reactivation.

## Registration files and event media

File questions accept PDF, JPEG, PNG or WebP, configurable per field with a 1-5 MB maximum. Browser checks improve feedback; the server independently checks limits, declared MIME and signatures. Files receive random storage keys, session-bound opaque upload references and a two-hour claim window. Registration claims the reference and stores its file metadata in the seat-allocation transaction. Only the owning authenticated organization can download a submitted attachment. Files are sent as attachments with `no-store`, `nosniff` and a restrictive CSP; there is no public storage mount. File references, filenames and media URLs never determine a filesystem path.

`UPLOAD_DIRECTORY` defaults to `.local/registration-files`, resolved from the repository root regardless of process working directory. `UPLOAD_QUOTA_MB` defaults to 250 MB per organization and includes pending plus submitted files; reservation is atomic. The API cleans expired unclaimed files every 15 minutes. `npm run uploads:cleanup` runs it explicitly. Cleanup claims the database record before unlinking so it cannot race a successful registration. Use a persistent private volume with backups when hosting. Local storage assumes a single shared API filesystem; multi-instance deployment needs shared private storage and is not load-tested here. MIME checks and conservative active-PDF rejection are not antivirus scanning.

Event media supports a banner, logo, gallery of up to 12 images with alternative text, an accessible lightbox and an HTTPS promotional video link. Videos open on explicit visitor action instead of loading an autoplay embed. Both templates use the shared preview/public renderer.

## Integration and database diagnostics

```powershell
npm run integrations:verify
npm run integrations:verify -- --live
npm run db:audit
npm run ui:review
```

The integration command records only configuration booleans and results in `docs/integration-diagnostics.json`. Without `--live` it makes no provider calls. With credentials and `--live`, SMTP connection/authentication is checked without sending a message, and a temporary Cloudinary image is uploaded then deleted. SMTP acceptance is not proof of inbox arrival. This workspace currently has neither provider configured; see the verification report for the real local SMTP test and Cloudinary contract evidence.

The database audit reads a consistent snapshot and checks tenant references, orphan references, allocation counters and indexes. It records an actual participant query plan without participant data or raw identifiers in `docs/database-audit.json`. UI review requires the seeded local demo plus generated admin credentials; screenshots including bearer tickets remain under ignored `.local/ui-review`, while `docs/ui-review.json` records axe and viewport results.

## Stack and structure

| Choice                                              | Reason                                                                                                                 |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| React, Vite, React Router                           | Fast iteration, nested event navigation and lazy editor routes                                                         |
| Tailwind CSS, shadcn-style Radix primitives, Lucide | Shared button patterns, accessible dialogs, coherent responsive styling                                                |
| TanStack Query                                      | Server caching, cancellation, invalidation and mutation states                                                         |
| React Hook Form + shared Zod contracts              | Consistent configured-form validation in the browser and API                                                           |
| dnd-kit                                             | Pointer/keyboard reordering with explicit button alternatives                                                          |
| Recharts                                            | Database-driven 30-day registration trends                                                                             |
| Express 5, Mongoose, MongoDB                        | A modular monolith with bounded embedded configuration, indexed independent participants and transactional allocations |
| JWT, bcrypt, HttpOnly rotating refresh cookies      | Short-lived access, secure password storage and revocable sessions                                                     |
| Nodemailer outbox, Cloudinary                       | Delivery after commit and externally managed image transformations                                                     |
| Vitest, Supertest, Playwright                       | Business-contract, database-security/race and browser-workflow verification                                            |

```text
apps/api/src/
  config/ database/ errors/ middleware/ integrations/ utils/
  modules/auth/ organizations/ events/ tickets/
  modules/registrations/ participants/ analytics/ public-events/ media/ admin/ uploads/
apps/web/src/
  app/ layouts/ providers/ hooks/ lib/ styles/
  components/ui/ common/
  features/auth/ dashboard/ events/ landing-builder/ form-builder/
  features/tickets/ participants/ organizations/ public-events/ analytics/ admin/
packages/shared/src/       # Runtime contracts and definition-driven validation
tests/e2e/                # Isolated full-stack browser tests
docs/                     # Architecture, API, evidence, screenshots and walkthrough
```

Architecture decisions and relationship diagram: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). API contracts: [docs/API.md](docs/API.md). Requirement tracking: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

### Application architecture

```mermaid
flowchart LR
  Web["React / Vite"] -->|"Same-origin /api"| API["Express 5"]
  Web -.-> Shared["Shared Zod contracts"]
  API -.-> Shared
  API --> Database[("MongoDB replica set")]
  API --> Files["Private attachment storage"]
  API --> Artwork["Local public artwork storage"]
  API -.-> Mail["SMTP outbox delivery"]
  API -.-> Images["Cloudinary images"]
```

SMTP and Cloudinary are optional external integrations. Images default to local storage when Cloudinary credentials are absent. Registration correctness depends on the database transaction; email delivery occurs after commit.

### Database relationships

```mermaid
erDiagram
  Organization ||--o{ Session : authenticates
  Organization ||--o{ Event : owns
  Event ||--o{ TicketCategory : offers
  Event ||--o{ Registration : receives
  TicketCategory ||--o{ Registration : allocates
  Registration ||--|| EmailDelivery : queues
  Organization ||--o{ RegistrationFile : stores
  Registration ||--o{ RegistrationFile : claims
  Organization ||--o{ MediaAsset : uploads
  Admin ||--o{ AdminSession : authenticates
  Admin ||--o{ AuditLog : records
```

Events embed bounded landing-page and form definitions. Registrations preserve event, ticket and answer snapshots; participants are separate indexed documents rather than an ever-growing event array. Full schema decisions, ownership boundaries and indexes are documented in [ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Data integrity and security

Organizations own sessions and events. Ticket categories, registrations and delivery records are independent collections. Events embed bounded landing and form definitions. Stable section/field IDs survive reorder and label edits. Each registration stores immutable field labels, types and submitted values, plus event and ticket snapshots.

Every organizer resource query, mutation, aggregation and export is tenant-scoped. Platform administrator cross-tenant operations require a separate verified administrator session and role. Unknown client organization IDs do not affect ownership. Registration uses sequential transaction operations to conditionally allocate the event and ticket category, create a participant and queue delivery. Unique normalized event/email and event/idempotency-key indexes protect retries and duplicates.

Access tokens are stored in memory. Refresh tokens are hashed at rest and rotated in HttpOnly cookies. Live-session checks revoke existing access tokens on logout. Exact origin checks and matching cookie/header CSRF tokens protect writes, including public registration. Web Locks serialize the session check and refresh rotation across tabs; StrictMode callers share the same restoration promise. Logs omit request bodies, authorization, cookies and QR secrets. React escapes plain text; no custom HTML or executable page configuration is supported. All queries are assembled from whitelisted, validated scalar values; search text is escaped. CSV cells escape quotes and prefix formula-like values.

Final reviewer setup, coverage and remaining submission steps: [docs/SUBMISSION.md](docs/SUBMISSION.md).

## Verified results

The final local audit on **11 December 2026** recorded:

| Check                                 | Result                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| API and shared contracts              | **57 tests passed**                                                                  |
| Full-stack Chromium workflows         | **8 tests passed**                                                                   |
| Screen review                         | **25 screens**, five viewport widths; zero reported axe violations or page overflows |
| Lint, formatting and production build | Passed                                                                               |
| Dependency audit                      | Zero known audited vulnerabilities at check time                                     |
| Clean reviewer setup                  | Install, database bootstrap, repeat seed and both generated-account logins passed    |

The correction pass reruns API/browser and quality checks; the screen-review and clean-setup results are retained from the earlier same-day audit. Automated accessibility checks do not establish complete WCAG conformance. External provider and infrastructure boundaries are recorded in [VERIFICATION.md](docs/VERIFICATION.md).

## Quality checks

```powershell
npm run lint
npm run format:check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit --audit-level=moderate
```

API tests create their own temporary MongoDB replica set. E2E tests start an isolated test API on 4101 and frontend on 5174, create their own organization, and cover signup → event creation → landing/template/reorder edits → custom form → free tickets → publication → visitor registration/QR → participant inspection/search/CSV. They also exercise unsaved changes and 360, 390, 768, 1024 and 1440 widths. Test processes do not use the local demo database.

Production build validates every API JavaScript file with `node --check`, validates the shared package syntax and builds Vite. No TypeScript tooling is needed. `.github/workflows/ci.yml` runs checks on GitHub; a local pass does not mean hosted CI has run.

## Deployment preparation

Use Node 24 LTS for the API and a managed MongoDB Atlas replica set. Set production `NODE_ENV=production`, `WEB_URL=https://your-domain`, a unique `JWT_SECRET`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax`, and `TRUST_PROXY` to the exact trusted proxy hop count. Configure SMTP and Cloudinary as needed. Back up the database and monitor API health and delivery failures.

Preferred topology: serve `apps/web/dist` and proxy `/api` to the Node process on the **same origin**. Run `npm ci`, `npm run build`, then `npm start -w @eventora/api`. Use a process supervisor or container. [docs/nginx.conf.example](docs/nginx.conf.example) demonstrates SPA fallback and API forwarding; supply your real domain and HTTPS certificate configuration. Build the API image from repository root with `docker build -f apps/api/Dockerfile -t eventora-api .`.

For Vercel/Netlify frontend plus Render/Railway backend, configure a frontend `/api/*` rewrite to the backend. Keep the browser-facing origin consistent and set `WEB_URL` to that frontend origin. A direct cross-site API requires `VITE_API_URL`, CORS, `SameSite=None`, secure cookies and browser third-party-cookie compatibility; the same-origin rewrite is preferable. Static hosting must fall back to `index.html` for application routes. Client-managed metadata does not guarantee social-crawler previews; server-rendered OG tags are not implemented.

API startup waits for declared model indexes before listening. For a large production database, manage index rollout through a deployment migration job. Configure a scheduled `npm run email:retry` job for pending/failed confirmations. Registration correctness depends on a replica set and unique indexes, not on a browser refresh interval. In-memory rate limits are per process; use an appropriate shared store if horizontally scaling. Transaction conflicts intentionally serialize allocations on a single event; very high-throughput ticket drops need separate load testing and design work.

A hosted deployment is not included. The local walkthrough is complete; repository publication and video hosting are pending submission steps.

## Scope and assumptions

- One authenticated account per organization; team invitations and participant accounts are out of scope.
- One normalized email per event; the same email can register for other events. Public registration requires email so confirmation has a destination.
- Date filters and charts use UTC. Event configuration stores UTC timestamps and an explicit display timezone.
- Registration ends at the earlier of its configured closing time, event end, capacity exhaustion or manual closure.
- No payment gateway: every ticket is free.
- All assignment core and bonus feature groups are implemented; individual coverage and verification boundaries are listed in [REQUIREMENTS.md](docs/REQUIREMENTS.md).
- External SMTP and Cloudinary credentials are absent in this workspace. SMTP is exercised against a real local sandbox. Cloudinary request options, metadata, MIME rejection and provider failures have contract tests; a live Cloudinary round trip is not claimed.
- Local artwork uploads and anonymous rendering are tested without provider credentials. Keep the MongoDB metadata and `MEDIA_DIRECTORY` together on persistent storage; serve `/api` through the same origin as the frontend. Artwork is public even when its event is a draft, so upload only material intended for publication. Participant files use a separate private store. Local artwork retains original bytes, has a 500-image workspace limit, and has no automatic resizing, malware scanning or unused-artwork cleanup.
- Organization signup/profile, event contact and dynamic registration phones share a 7–15 digit format rule with optional leading `+`, spaces, parentheses and hyphens. Event/landing contact phones can be empty; organization phones are required. This validates syntax, not phone ownership or deliverability.
- No password recovery, email ownership verification, organization teams, staff QR check-in, consent automation or cancellation notification service.
- The QR token is a private ticket-view credential; it is not an anti-sharing check-in system.
- No autosave; explicit saves show dirty/pending/saved states and revision conflicts.
- No claims of complete WCAG conformance, inbox arrival, external-provider success, cloud deployment readiness or high-load performance without their respective verification.

See [docs/VERIFICATION.md](docs/VERIFICATION.md) for actual executed evidence and current limits. A captioned local walkthrough is recorded at `.local/eventora-demo.webm` (3 minutes 40 seconds, no audio); see [docs/DEMO.md](docs/DEMO.md). Video hosting and submission have not been performed. Prepared repository metadata and the remaining publication steps are in [docs/GITHUB.md](docs/GITHUB.md).
