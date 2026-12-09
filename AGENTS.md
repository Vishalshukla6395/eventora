# Eventora engineering guide

- This repository uses npm workspaces, JavaScript with shared Zod validation, MongoDB and Express 5.
- Treat docs/REQUIREMENTS.md as the implementation and verification ledger. Record evidence honestly.
- Tenant identity comes only from the verified session. Every private query must include organizationId.
- Registration capacity changes and participant insertion must share one MongoDB transaction. Never parallelize operations inside a transaction.
- Public pages and builder previews share one renderer. Keep field IDs stable; registrations preserve label/type/value snapshots.
- Never commit .env files, session cookies, actual participant information or credentials.
- Run npm run lint, npm test, npm run build and relevant Playwright tests after meaningful changes.
- No Git push or deployment is requested. Keep changes local and maintain incremental commits.
