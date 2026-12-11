# Verification record

Re-audited locally on **11 December 2026** against every individual requirement in the original six-page assignment PDF and the supplied Eventora brief. All six rendered pages were inspected. The user's JavaScript/JSX instruction governs implementation. [REQUIREMENTS.md](REQUIREMENTS.md) maps each core and bonus criterion to implementation and evidence; the evaluator determines the score.

## Final executed checks

| Check                              | Actual result and boundary                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                     | Passed, zero warnings                                                                                                                                                                                                     |
| `npm run format:check`             | Passed                                                                                                                                                                                                                    |
| `npm test`                         | **51 passed**, four suites; real isolated MongoDB replica sets, API/security/shared validation and a real local SMTP sandbox                                                                                              |
| `npm run test:e2e`                 | **7 passed**, isolated API/MongoDB/Vite and Chromium; product APIs are exercised end to end                                                                                                                               |
| `npm run build`                    | Passed: API/shared JavaScript syntax checks and Vite production bundle                                                                                                                                                    |
| `npm audit --audit-level=moderate` | Zero known vulnerabilities at check time                                                                                                                                                                                  |
| JavaScript-only application        | No application `.ts`, `.tsx` or `tsconfig` files; dependencies may contain their own declarations                                                                                                                         |
| `npm run ui:review`                | **25 screens**, desktop axe WCAG-tagged checks and five widths (360, 390, 768, 1024, 1440); zero reported axe violations, page overflows or uncaught browser errors                                                       |
| `npm run db:audit`                 | Consistent snapshot: 3 fictional organizations, 7 events, 9 categories and 143 registrations; zero tenant-reference/orphan/counter errors; actual participant query uses the intended compound index without a SORT stage |
| `npm run integrations:verify`      | Both external SMTP and Cloudinary **not configured**; no live calls made                                                                                                                                                  |
| Walkthrough                        | Completed captioned 1440x1000 WebM, **219.8 seconds (3:40)** verified from media metadata; representative frames reviewed; zero captured browser errors                                                                   |

Machine-readable evidence: [UI review](ui-review.json), [database audit](database-audit.json), [integration diagnostics](integration-diagnostics.json), [recording metadata](demo-recording.json). Tracked screenshots contain fictional demo data only. Bearer-ticket screenshots, generated passwords, uploaded files, logs, browser traces and the video remain under ignored `.local` or test-output directories.

## Functional, integration and security coverage

The existing core suites retain tenant-isolation checks, password hashing/projection checks, login/refresh/expiry/logout/replay checks, cross-tab CSRF, hostile-origin rejection, NoSQL-shaped input rejection, private drafts and previews, revision conflicts, publication prerequisites, capacity edits, normalized-email uniqueness, idempotency mismatches and retries, historical label snapshots, filtered tenant-scoped CSV and formula escaping. Concurrent requests for the final event/category seat leave counters and participant rows consistent. Registration, counters, file claims and the outbox share sequential operations in one MongoDB transaction.

Added tests cover separate organizer/admin audiences, password exclusion, owner/moderator/auditor RBAC, live disable/role checks, refresh replay, strict pagination/projections, suspension/session revocation/reactivation, takedown/restoration/audit and preservation of registrations. Concurrent moderation and suspension requests race registrations while preserving allocation integrity. Moderated or suspended event tickets report unavailable rather than confirming an active event.

File tests cover successful private upload, transactional claim and snapshots, idempotent replay, byte-exact authorized download, foreign-tenant rejection, cross-browser/event/field references, expiry, cleanup and quota. Forged tokens, executables, active PDF directives, MIME mismatches, forbidden formats, oversized content and missing CSRF are rejected without allocating a seat. Cloudinary contract tests check stream options, safe metadata, signature validation, unavailable configuration and provider failure. These are adapter tests, not live Cloudinary proof.

A real local SMTP server exercises initial transport failure followed by successful retry without duplicating a participant, seat or message. Provider acceptance does not establish inbox arrival. No external recipient was contacted during the demonstration recording.

## Browser and visual coverage

The core browser workflow covers organization signup, three-step wizard, template/hero customization, speaker section editing, actual pointer and keyboard drag-and-drop, saved order after reload, custom validation, tickets/capacity, publication, anonymous registration, actual email failure feedback, QR download, participant details/search and CSV. Additional browser tests cover two gallery images/lightbox navigation, a promotional video link, required private files, rejected-file retry, attachment download, admin pagination, suspend/reactivate, take down/restore, unavailable-ticket feedback, audit entries and read-only auditor access.

Other checks exercise unsaved changes, concurrent multi-tab session restoration, equivalent localhost origins, real loading skeletons/button pending states, an empty workspace and network-error recovery. The screen review includes auth, organization settings, all wizard steps, every event editor, preview/public/confirmation, unavailable/not-found states and all admin sections. Desktop and mobile screenshots were visually inspected. Participant tables and tab strips scroll within their own containers.

The refinement removed duplicate event headings, sidebar promotions and unnecessary copy; standardized spacing and navigation; added the missing past-event list; improved file/media feedback; contained mobile table overflow; and corrected measured status/toast/control contrast. Preview and public pages still use the same renderer. Tickets retain/display the event timezone, with a legacy fallback.

## Remaining limitations and external verification

- **External SMTP authentication and inbox arrival:** credentials absent. Only the real local sandbox and retry behavior are verified. The diagnostic `--live` option can verify configured SMTP connection/authentication without sending mail.
- **Live Cloudinary upload/deletion:** credentials absent. Contract/failure tests pass; the diagnostic `--live` option can upload and remove a temporary image when configured.
- **Accessibility:** automated axe, responsive layout, selected keyboard interaction and visual review passed. Manual assistive-technology testing and complete WCAG 2.2 AA conformance are not established.
- **Infrastructure:** native local replica-set execution is verified. Docker runtime, cloud deployment, proxy/HTTPS production cookies, backups/restore, monitoring, hosted CI and production load have not been executed. No deployment or Git push was requested.
- **Private storage:** the implementation assumes one shared API filesystem and persistent private storage. Multi-node object storage, antivirus scanning and deployment-specific retention policy remain operational decisions. Signature checks and conservative active-PDF rejection are not malware scanning.
- **Scaling:** rate limits are process-local; large ticket drops and horizontal deployment need shared limits and load testing. Escaped search is bounded to a tenant, not a full-text search service. Admin audit immutability is enforced by the application, not an external WORM service.
- **Submission:** a local captioned video is complete; narration, external hosting, GitHub publication and submission to the assignment recipient have not been performed.

No application core or bonus feature is intentionally deferred. This report records local evidence and does not certify production readiness or guarantee 110/110 marks. Vite reports two upstream Zod pure-annotation warnings; the production build succeeds.

## Final submission-readiness follow-up

The final audit re-read the original PDF and checked the existing ledger against all modules. All 25 screen captures were reviewed again; no additional product redesign was justified. Fresh browser coverage now submits all nine core control types, recovers from three invalid inputs, checks all ten landing sections and verifies every stored answer. Its first attempt reached confirmation but exposed a pagination-shape mistake in the new test; the test was corrected to use the existing API contract.

A separate clean Git checkout installed dependencies, generated its own environment, started a distinct replica set, seeded twice, generated admin access and signed into both interfaces through Chromium. The seeded public page loaded and no browser errors were captured. To preserve the running original app, this concurrent checkout used API port 4102 with the documented API_PROXY_TARGET override; its frontend used default port 5173. No original credentials or database were copied.

The clean install exposed an unused MongoDB binary download during dependency postinstall. Package configuration now skips that download; the helper/tests still obtain their pinned 8.0.17 binary when needed. The helper's startup message now reports the actual chosen database port. These are setup corrections only. No dependency or application feature was added.

Git inspection found no prohibited tracked artifacts or prohibited historical paths and no configured secret values in tracked files. This check covers known configured secrets and sensitive paths, not a claim that a dedicated history secret scanner has exhaustively detected every possible unknown credential. Video metadata and sampled frames were checked against all required walkthrough stages; playback is 219.8 seconds. External repository access and a hosted video link remain submission steps.

A repeated verification run during concurrent dependency replacement hit MongoDB and Vite startup timeouts. The subsequent API run passed all 51 tests. The final browser-suite result is recorded in the check table above; these startup failures were investigated rather than counted as passing runs. The clean `npm ci` completed with 614 packages installed and zero audited vulnerabilities. Its npm script-review notices were informational in this environment; generated-account browser login was checked again after installation.

The final full browser suite passed all seven tests in 2.9 minutes. The clean reviewer services were stopped after verification. Its checkout remains under ignored `.local/reviewer-checkout` because automatic approval review rejected recursive removal with the stated reason "blocked by policy"; no temporary checkout files are tracked.
