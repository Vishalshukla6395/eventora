# Requirements and implementation ledger

Sources: supplied Eventora brief and all six pages of the Addon Shareware hiring assignment, dated 8 December 2026, reviewed 9 December 2026. The PDF arrived after foundation work; no core-module conflicts were found.

PDF evaluation: core modules 1–9 (40 points), landing/form builder (20), security (10), code quality (10), database (10), UX (5), documentation/Git (5), bonuses (up to 10). The PDF permits AI tools, asks candidates to understand their code, prioritizes working core functionality, and specifies individual submissions. Submission materials are repository, README, 3–5 minute video; live deployment is recommended, not mandatory. Preparing materials does not authorize sending a submission, contacting reviewers, creating public repositories or deploying.

Status vocabulary: planned, implemented, verified, blocked, deferred. Compilation alone is not functional verification.

| Milestone             | Requirements                                                                                                                                                                                      | Status / evidence                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 Foundation          | npm monorepo; JavaScript; shared Zod contracts; Mongo indexes; modular API; access/refresh auth; rotation/revocation; cookies; CSRF/origin checks; tenant isolation; errors/logging/rate limits   | Verified by tenant/session/CSRF integration tests; JavaScript source and configuration.                                                    |
| 2 Events              | Organization profile; real dashboard aggregates; wizard; drafts; edit/resume; schedule/mode/location/contact/media; publish/unpublish; close/cancel/delete safeguards                             | Verified in API tests and wizard-to-publication E2E; event/organization image provider calls need credentials.                             |
| 3 Landing builder     | Three-panel editor; shared public renderer; ten section types; add/remove/duplicate/reorder; keyboard alternatives; two templates; colors/fonts/images; responsive preview; save/dirty protection | Implemented; template, hero, add, up/down reorder, persistence and public rendering verified in E2E; keyboard drag not manually exercised. |
| 4 Forms/tickets       | Nine required field types; stable IDs; presets; required/options/help/defaults; runtime client/server validation; preview; free ticket categories; overall/category limits; registration windows  | Verified by shared definition tests, API capacity/window tests and browser form/ticket workflow.                                           |
| 5 Public registration | Slugs; draft privacy; authenticated preview; states; transaction-safe allocation; duplicate/retry policy; historical snapshots; confirmation; email status and retry                              | Verified: final-seat race, duplicate/idempotent retries, draft privacy, QR, email failure and local SMTP retry.                            |
| 6 Management          | Participant details/search/category/date filters/sort/server paging; filtered CSV with formula defense; database charts and category analytics                                                    | Verified: tenant-scoped filters/export tests, participant details/search/export E2E and database charts.                                   |
| 7 QA/bonuses          | Critical integration tests incl tenant attacks/races/refresh/email failure; full E2E; responsive checks; QR tickets; no mocked product metrics                                                    | 25 API/shared tests and 2 full-stack browser tests; 5 viewport widths; automated accessibility audit and screenshots.                      |
| 8 Handoff             | Seed; env examples; replica-set Compose; API docs; CI; screenshots; setup/deployment instructions; demo walkthrough; final audit                                                                  | Docs, seed, env examples, CI and deployment configuration prepared; cloud, Docker runtime and video recording remain unverified.           |
| Bonus admin           | Cross-tenant platform operations with distinct admin role                                                                                                                                         | Deferred: separate admin login, org activation/deactivation and event takedown are not implemented.                                        |
| Bonus uploads         | Cloudinary event media; optional participant uploads; video/gallery                                                                                                                               | Organization/event image integration implemented; Cloudinary provider not exercised. Participant files and video/gallery deferred.         |

## Module dependencies

Shared contracts → authentication/organizations → events → landing/forms/tickets → publication → public registration → participants/analytics/export. Media integrates with organization/event editors. Confirmation email consumes committed registrations and must never determine transaction success.

## Final audit checklist

- [x] Review original assignment PDF: all six pages extracted and rendered, including submission rules and evaluation weights.
- [x] Execute core API integration and concurrency tests against a replica set.
- [x] Execute primary browser workflow against real API/database.
- [x] Inspect authentication, dashboard, event wizard, editors, tickets, public event and participant screens.
- [x] Validate widths 360, 390, 768, 1024 and 1440.
- [x] Verify empty/error screens, dirty navigation and modal behavior in browser tests; review loading layouts in source and rendered screens.
- [ ] Complete manual screen-reader audit, keyboard drag exercise and slow/offline network testing. Automated axe checks do not establish full WCAG conformance.
- [x] Run lint, tests, production build, dependency audit.
- [x] Record external email/media/deployment limits separately.
