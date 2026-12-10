# Verification record

Local work on 9 December 2026. This record distinguishes executed checks from implementation and external-service assumptions. The original six-page assignment and the supplied Eventora brief informed the requirement ledger. The user's later JavaScript instruction supersedes the initial TypeScript choice.

## Executed

Follow-up on 10 December 2026: fixed development origin handling so `localhost` and `127.0.0.1` share the configured protocol and port in the allowlist. CORS and CSRF use the same policy; production remains restricted to `WEB_URL`. `npm run lint`, all 36 API/shared tests, and `npm run build` passed. The targeted Playwright localhost signup/session-refresh test passed. Its first run reached another project's IPv6 localhost listener; the test now explicitly resolves localhost to the IPv4 listener used by its isolated Vite server. The running demo was verified on port 5180 because another project occupies 5173; API health and the public demo endpoint both returned 200.

| Check                              | Evidence and boundary                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint`                     | Passed with zero warnings; JavaScript and React Hook rules enabled                                                                         |
| `npm test`                         | 25 tests passed across API integration and shared-definition suites; real temporary MongoDB replica set                                    |
| `npm run test:e2e`                 | 2 Playwright tests passed against isolated Express/MongoDB/Vite processes, without mocked product APIs                                     |
| `npm run build`                    | API and shared JavaScript syntax checks passed; Vite production bundle built successfully                                                  |
| `npm audit --audit-level=moderate` | Zero known vulnerabilities in the installed lockfile at check time                                                                         |
| JavaScript conversion              | No `.ts`, `.tsx` or `tsconfig` application files; no direct TypeScript dependencies or typecheck scripts                                   |
| Demo seed                          | Executed twice; upserts preserve existing configurations and avoid duplicate demo rows; dedicated `_demo` database guard enforced          |
| Screenshots                        | Ten screenshots captured from the seeded database without uncaught browser page errors; desktop and mobile artifacts in `docs/screenshots` |

## Critical behavior covered

API/shared tests cover password hashing and field exclusion; invalid credentials; token expiry/refresh; logout revocation; refresh-token replay; origin and CSRF rejection; stable CSRF across tabs; NoSQL-shaped input; private drafts; cancelled draft privacy; all relevant foreign-organization access paths; save revision conflicts; ticket prerequisites; stored section configuration; runtime dynamic field types/options/min/max; unknown answers; duplicate normalized emails; changed idempotency payloads; retry safety; invalid/foreign ticket selection; category and overall concurrent capacity claims; **six simultaneous requests for one final seat**; historical field labels after editing; capacity reduction safeguards; retained participants; filtered and authorized CSV; formula escaping; opening/closing/manual-close/unpublish/cancel states; QR downloads; email failure; and successful delivery retry through a **local SMTP server** without duplicating a message or seat.

The primary browser test covers organization signup → three-step event wizard → template/accent/hero customization → add and reorder a speaker section → custom form field → free ticket setup → publish → registration from a separate visitor context → actual delivery-failure notice → QR download → participant detail/search → filtered CSV download → responsive public and editor layouts → unsaved-change dialog. A second test checks authentication layouts and unavailable public pages.

The public page, editor, and login are checked for page overflow at 360, 390, 768, 1024 and 1440 CSS pixels. Scrollable participant tables and tab strips intentionally scroll within their own regions. Screenshots support visual inspection, not exhaustive device testing.

## Accessibility

`node scripts/audit-demo.js` passed with zero reported violations on login, dashboard, landing editor (including its preview iframe), form editor, tickets, participants and the public event. The latest machine-readable results are in `docs/accessibility-audit.json`. Contrast and pointer-target findings were addressed and the audit rerun. This is an automated desktop review; manual screen-reader, keyboard drag and full WCAG 2.2 AA conformance are not established.

## Fixes found through verification

- Date formatting with time options now uses `Intl.DateTimeFormat`.
- Successful draft creation clears the dirty guard before navigating.
- Auth context and hooks are separated so development refreshes preserve provider identity.
- Hidden file inputs retain one-pixel dimensions and no longer overflow desktop editor pages.
- Preview viewports render at their actual device widths inside a scaled iframe using the shared page renderer.
- CSRF tokens remain stable across tabs; Web Locks serialize refresh rotation between tabs.
- Email-processing failures after commit cannot reverse registration success.
- Model indexes finish initializing before the API accepts requests.
- Required numeric fields reject empty input and nonnumeric values.
- Low-contrast status and helper text and undersized editor controls were refined from measured accessibility findings.

## External or unexecuted

- Real SMTP/provider credentials and inbox arrival: **not verified**. A local SMTP sandbox verifies transport and retry handling; an SMTP acceptance is not proof of inbox delivery.
- Cloudinary upload/transform provider: **not verified**, credentials absent. MIME/signature validation and the configuration-unavailable response are implemented.
- Docker runtime: **not verified**; Docker daemon was unavailable and the installed CLI did not provide a working Compose subcommand. A native local replica set was used instead. Compose and Dockerfile are supplied for review.
- Cloud deployment, DNS, HTTPS proxy/cookie behavior, backups, monitoring and hosted GitHub Actions: **not executed**.
- Manual screen-reader review, complete keyboard-drag verification, offline/slow-network behavior, extreme event load and multi-process rate limits: **not verified**.
- Platform admin panel, participant file uploads and video/gallery bonuses: **deferred**.
- Submission video: walkthrough script prepared; video not recorded/uploaded. GitHub publication, reviewer access and submission form: **not performed**.

Vite emits two warnings about misplaced pure annotations in upstream Zod comments; the build succeeds and the application does not suppress these warnings. No claims of production readiness follow from local checks alone.
