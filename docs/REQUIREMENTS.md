# Requirements and implementation ledger

Source: supplied Eventora brief, received 9 December 2026. The original Addon Shareware assignment PDF was not attached. Reconciliation with that PDF remains open; do not imply it was reviewed.

Status vocabulary: planned, implemented, verified, blocked, deferred. Compilation alone is not functional verification.

| Milestone | Requirements | Status / evidence |
| --- | --- | --- |
| 1 Foundation | npm monorepo; strict TS; shared Zod contracts; Mongo indexes; modular API; access/refresh auth; rotation/revocation; cookies; CSRF/origin checks; tenant isolation; errors/logging/rate limits | Planned |
| 2 Events | Organization profile; real dashboard aggregates; wizard; drafts; edit/resume; schedule/mode/location/contact/media; publish/unpublish; close/cancel/delete safeguards | Planned |
| 3 Landing builder | Three-panel editor; shared public renderer; ten section types; add/remove/duplicate/reorder; keyboard alternatives; two templates; colors/fonts/images; responsive preview; save/dirty protection | Planned |
| 4 Forms/tickets | Ten field types; stable IDs; presets; required/options/help/defaults; runtime client/server validation; preview; free ticket categories; overall/category limits; registration windows | Planned |
| 5 Public registration | Slugs; draft privacy; authenticated preview; states; transaction-safe allocation; duplicate/retry policy; historical snapshots; confirmation; email status and retry | Planned |
| 6 Management | Participant details/search/category/date filters/sort/server paging; filtered CSV with formula defense; database charts and category analytics | Planned |
| 7 QA/bonuses | Critical integration tests incl tenant attacks/races/refresh/email failure; full E2E; responsive checks; QR tickets; no mocked product metrics | Planned |
| 8 Handoff | Seed; env examples; replica-set Compose; API docs; CI; screenshots; setup/deployment instructions; demo walkthrough; final audit | Planned |
| Bonus admin | Cross-tenant platform operations with distinct admin role | Deferred until core stable; exact assignment scope unknown |
| Bonus uploads | Cloudinary event media; optional participant uploads; video/gallery | Event media planned; participant uploads deferred |

## Module dependencies

Shared contracts → authentication/organizations → events → landing/forms/tickets → publication → public registration → participants/analytics/export. Media integrates with organization/event editors. Confirmation email consumes committed registrations and must never determine transaction success.

## Final audit checklist

- [ ] Review original assignment PDF when supplied.
- [ ] Execute core API integration and concurrency tests against a replica set.
- [ ] Execute primary browser workflow against real API/database.
- [ ] Inspect authentication, dashboard, event wizard, editors, tickets, public event and participant screens.
- [ ] Validate widths 360, 390, 768, 1024 and 1440.
- [ ] Check loading, empty, error, keyboard, focus, destructive action and dirty states.
- [ ] Run lint, strict typecheck, tests, production build, dependency audit.
- [ ] Record external email/media/deployment limits separately.
