# Eventora submission-readiness report

Audited locally on 11 December 2026 against the original six-page assignment. JavaScript/JSX throughout; React, Express 5, MongoDB/Mongoose and Node.js. Final corrections are limited to shared phone validation, name-field restrictions, the past-event separator and credential-free image storage. No dependency was added.

## Requirement coverage

| Assignment area                           | Functional evidence                                                                                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization authentication and isolation | Signup/login/logout, private dashboards and server-side tenant attack tests                                                                                 |
| Dashboard and event creation              | Real totals, upcoming/past lists, activity, three-step creation, details/media editing                                                                      |
| Landing builder                           | All required sections, customization, shared preview/public renderer, saved edits and order                                                                 |
| Dynamic forms                             | All nine core types submitted through Chromium; validation recovery and every persisted answer checked                                                      |
| Tickets, publishing and registration      | Multiple free categories, limits/windows, remaining seats, automatic closure, readable public link, confirmation/outbox                                     |
| Event management                          | Analytics, participant details/search/category/date filters, pagination, CSV and lifecycle actions                                                          |
| Bonus features                            | Separate admin/RBAC/moderation, private file fields, two templates, pointer/keyboard dragging, min/max rules, charts, QR downloads, gallery and video links |
| UI/UX                                     | Every screen reviewed; loaders, skeletons, empty/error/retry states and five viewport widths checked                                                        |

Individual criteria and evidence: [REQUIREMENTS.md](REQUIREMENTS.md). Schema diagram and decisions: [ARCHITECTURE.md](ARCHITECTURE.md).

## Verification

- Lint, formatting, production build and dependency security audit passed; zero known audited vulnerabilities.
- **57 API/shared tests** and **8 Chromium browser tests** passed against isolated replica sets, including the phone/name corrections and actual local image uploads/public rendering.
- Earlier same-day audit: **25 screens** reviewed at 360, 390, 768, 1024 and 1440 widths; zero reported axe violations, page overflows or uncaught browser errors. The scoped correction pass reran browser regressions rather than this full screen review.
- Clean-checkout install, isolated database bootstrap, repeat seed, generated organizer/admin login and seeded public event verified.
- No prohibited tracked artifacts/historical paths, current configured secrets in tracked files or TypeScript application files found.
- Captioned local video: **3:40**, all required core walkthrough stages present. Details and boundaries: [VERIFICATION.md](VERIFICATION.md).

## Exact reviewer setup

Tested with Node.js 24.18.0 and npm 11.16.0. Prerequisites: Node.js 24 LTS, npm, internet for initial dependency/binary downloads, and available ports 27017, 4100 and 5173. A separate MongoDB installation is unnecessary for this local workflow.

```powershell
git clone <provided-repository-url> Eventora
cd Eventora
npm ci
npm run db:local
```

Keep that terminal open. It generates ignored `apps/api/.env` with random secrets and starts a persistent replica set. In a second terminal at the repository root:

```powershell
npm run seed
npm run admin:create -- --demo
npm run dev
```

Open http://127.0.0.1:5173 (or the configured WEB_URL). Organizer email: `hello@eventora.demo`; admin email: `admin@eventora.demo` at `/admin/login`. Generated passwords are in `.local/demo-access.txt` and `.local/admin-access.txt`. Neither password is committed. Public sample: `/event/design-matters-summit-demo`. No provider credentials are needed for local UI, image uploads, registration, QR, CSV or private participant files. `MEDIA_PROVIDER=auto` defaults to local images without Cloudinary credentials. See README for custom ports and Docker alternatives.

For verification, run `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e` and `npm audit --audit-level=moderate`.

## Known limits and handoff

SMTP is verified against a real local sandbox; external credentials and inbox arrival are unverified. Actual local image uploads, persistence and public rendering are verified without credentials. Cloudinary adapter/failure tests pass, but a live Cloudinary round trip remains unverified. `npm run integrations:verify -- --live` supports configured SMTP authentication and a temporary Cloudinary upload/delete. Manual screen-reader conformance, Docker/cloud runtime, backups and high-load/multi-node operation are unverified. Both artwork and private files need persistent storage and MongoDB metadata; local artwork has no automatic resizing or unused-image cleanup. Content checks are not antivirus scanning. Two upstream Zod annotation warnings and an npm ESLint deprecation notice do not fail checks; no unrequested toolchain upgrade was made.

**Before submission:** provide the GitHub repository/reviewer access and host the reviewed `.local/eventora-demo.webm` on Loom or unlisted YouTube. The recording contains a fictional private ticket; inspect it before sharing. Deployment is recommended by the assignment, not mandatory. No push, hosting, contact or submission has been performed. The evaluator awards marks; this audit does not guarantee 110/110.

Repository description, topics and the ordered publication/submission checklist are prepared in [GITHUB.md](GITHUB.md). Generated organizer/admin credentials were rechecked successfully during the earlier submission preparation, and the full 219.8-second recording played to its ended state in Chromium at 8x speed without a decode error. Those setup/video checks predate the final scoped corrections; the new regression evidence is recorded in [VERIFICATION.md](VERIFICATION.md).
