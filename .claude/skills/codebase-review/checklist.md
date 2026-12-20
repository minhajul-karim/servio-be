# servio-be review checklist

Each item is a check you can verify by reading code or grep. Read how existing routes in `src/modules/*` do it first; deviations from siblings need a reason.

## Access control

- Every new route has `requireAuth` unless it is deliberately public (register, login, verify, reset). Check the router, not just the controller.
- Every route restricted by role has `requireRole(...)` (`src/common/middlewares/require-role.ts`), after `requireAuth`.
- Organization and menu admin routes are super-admin only.
- Object access checks ownership or scope (no IDOR): ids from params/body are not trusted without a check against `req.user`.
- Roles come from the DB or the verified token, never from request input.
- Mutating routes are not reachable with a weaker role than the sibling read routes imply.

## Input validation

- Every body, query and params use the `validate` middleware with a zod schema (`src/common/middlewares/validate.ts`); `validate(schema, "query")` for query.
- Schemas bound string lengths, array sizes and numeric ranges; no `z.any()`, no unvalidated `req.body` fields used.
- Unknown fields cannot reach Prisma (no spreading `req.body` into `data`/`where`).

## Error handling (Prisma)

- The error handler (`src/common/middlewares/error-handler.ts`) maps only P2002; P2025 and P2003 must be caught in the service or handler, or they become 500.
- Prisma errors are mapped to 4xx on user-reachable paths: P2002 (unique) to 409, P2025 (not found) to 404, P2003 (foreign key) to 409/400. Check `src/common/middlewares/error-handler.ts` and the service for each.
- No raw Prisma/DB error, stack trace or SQL reaches a response. Use `AppError` (`src/common/errors/app-error.ts`).
- No `$queryRaw`/`$executeRaw` with string interpolation; use tagged templates.
- Multi-step writes that must succeed together use a transaction.

## Migrations

- A new migration is added; an already-merged migration is never edited.
- `prisma/schema.prisma` and the migration SQL match (no schema change without a migration, and vice versa).
- No silent data loss: DROP COLUMN/TABLE, column type change, rename without data copy, shrinking a type.
- No NOT NULL column added without a default or backfill on a populated table.
- New unique constraints or FKs cannot fail on existing data; delete rules (cascade vs restrict) are intended.

## Secrets and sensitive data

- No secrets, tokens, OTPs or password hashes in code, fixtures, logs (`console.*`) or responses.
- User responses go through the `publicUserSelect` allowlist pattern; no `select *` style leaks of `passwordHash`, OTP or token fields.
- New env vars are validated in `src/env.ts` and added to `.env.example`; none have unsafe defaults.
- Cookies/tokens: sensible expiry, not logged.

## Rate limiting

- Sensitive endpoints (login, OTP, email sending, password change/reset, any new expensive or enumeration-prone route) use limiters from `src/common/middlewares/rate-limit.ts`.
- New routers apply the general request limiter like `auth.routes.ts`.

## Tests

- Every new route has tests in `tests/` following the existing folder layout and helpers (`tests/helpers`).
- Tests cover 401 (no token), 403 (wrong role), 400 (validation), 404 (missing), 409 (conflict) where applicable, plus the happy path.
- No `.skip`/`.only`, no deleted or weakened assertions to get green.
- Tests use the `_test` database guard and do not touch real services.

## API docs and handoff

- New module routers are registered in `moduleRouters` (`src/app.ts`) and their paths in `src/docs/openapi.ts`.
- New or changed routes are documented in the OpenAPI/`/docs` source (`*.openapi.ts`); `tests/docs-coverage.test.ts` enforces it, so it must pass.
- `docs/frontend-handoff.md` is updated for frontend-visible changes (new screens/flows, error codes, behaviour). It holds screen advice only; endpoint facts live in `/docs`.
- If `CONTEXT.md` exists in the repo root, domain terms match it. Skip silently if absent.

## CI, workflows and dependencies

- Workflow changes: third-party actions pinned to a full commit SHA, `permissions` minimal (job-level where possible), no secrets exposed to fork PRs, no `pull_request_target` with checkout of PR code.
- New dependencies in `package.json`: necessary, maintained, no known vulnerabilities, not duplicating an installed package; lockfile updated consistently.

## Conventions

- JS/TS style from the project rules: no needless comments (single-line `//` or the repo's block style), braces on every `if`/`else`, blank line between functions, top-level `function`, inner arrow consts.
- Module layout matches `src/modules/<name>/` (routes, controller, service, schema, openapi).

## OWASP API Security Top 10 mapping

BOLA (object-level authz, IDOR) | broken authentication | broken object property level authz (mass assignment, excessive data exposure) | unrestricted resource consumption (rate limits, pagination caps, body size) | broken function-level authz (role checks) | unrestricted access to sensitive flows | SSRF | security misconfiguration (CORS, headers, env) | improper inventory (undocumented routes) | unsafe consumption of third-party APIs.
