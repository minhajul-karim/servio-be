# servio-be

Backend API for **Servio**, a restaurant platform. Companies own brands, brands have stores, stores have staff and menus, and customers order from them.

Right now the **auth module is complete**: registration, email verification, login with an emailed one-time code (OTP), sessions with refresh tokens, and password recovery. Companies, brands and stores now have CRUD endpoints for the super admin, while staff and menus are modeled in the database schema but have no endpoints yet.

## API documentation

The API documents itself. Live (hosted on Render, see "Deployment"):

- Docs: <https://servio-be-lt5w.onrender.com/docs>
- Spec: <https://servio-be-lt5w.onrender.com/openapi.json>
- Health: <https://servio-be-lt5w.onrender.com/health>

Locally, with the server running:

- **[`/docs`](http://localhost:5000/docs)**: interactive reference. Lists every endpoint with its fields, limits, status codes, error codes and examples, and lets you send test requests from the browser.
- **[`/openapi.json`](http://localhost:5000/openapi.json)**: the raw OpenAPI 3 spec. Frontend apps can generate TypeScript types from it (for example with `openapi-typescript`).

Both are built from the same Zod schemas that validate requests, so they always match the running code. A test fails if a route is missing from the docs.

For screen-by-screen advice on using the API from a frontend, see [`docs/frontend-handoff.md`](docs/frontend-handoff.md).

## Tech stack

| Area       | Tool                                                       |
| ---------- | ---------------------------------------------------------- |
| Runtime    | Node.js 24 (see `.nvmrc`), TypeScript                      |
| HTTP       | Express 5, Helmet, CORS, express-rate-limit                |
| Database   | PostgreSQL 16, Prisma 7 (with the `pg` driver adapter)     |
| Validation | Zod 4                                                      |
| API docs   | OpenAPI built from the Zod schemas, shown with Scalar      |
| Auth       | JWT access tokens, hashed refresh tokens, bcrypt passwords |
| Email      | Brevo HTTP API (plain `fetch`)                             |
| Tests      | Vitest + Supertest against a real Postgres database        |
| Tooling    | pnpm, ESLint, Prettier, GitHub Actions                     |

## Getting started

### Prerequisites

- Node.js 24 (`nvm use` picks it up from `.nvmrc`)
- pnpm 10 (`corepack enable` installs the version pinned in `package.json`)
- Docker, for the local Postgres
- A free [Brevo](https://www.brevo.com) account with a verified sender and an API key, for sending emails

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Start Postgres (exposed on localhost:5435)
docker compose up -d

# 3. Create your env file and fill it in (see "Environment variables")
cp .env.example .env

# 4. Generate the Prisma client (written to src/generated/prisma, not committed)
pnpm exec prisma generate

# 5. Apply the database migrations
pnpm exec prisma migrate dev

# 6. Start the dev server with auto-reload
pnpm dev
```

With the Docker database, use:

```
DATABASE_URL="postgresql://servio:servio@localhost:5435/servio?schema=public"
```

Check it's running: `curl http://localhost:<PORT>/health` should return `{"status":"ok"}`.

### Environment variables

The app checks these on startup (`src/env.ts`) and exits with a clear error if any are missing or invalid.

| Variable        | Required | Default | Notes                                                                                    |
| --------------- | -------- | ------- | ---------------------------------------------------------------------------------------- |
| `DATABASE_URL`  | yes      |         | Postgres connection string                                                               |
| `PORT`          | no       | `5000`  | Port the API listens on                                                                  |
| `TRUST_PROXY`   | no       | `0`     | Number of proxies in front of the app. `0` locally, `1` behind one proxy (Render, nginx) |
| `JWT_SECRET`    | yes      |         | At least 32 characters                                                                   |
| `FRONTEND_URL`  | yes      |         | Allowed CORS origin, and the base of links in emails (verify email, reset password)      |
| `BREVO_API_KEY` | yes      |         | Brevo API key used to send emails                                                        |
| `MAIL_FROM`     | yes      |         | Sender address, must be verified in Brevo                                                |
| `BCRYPT_ROUNDS` | no       | `12`    | Password hashing cost, 4–15. Must be at least 10 outside tests                           |

Pick a `PORT` that doesn't clash with the frontend's port in `FRONTEND_URL`.

## Scripts

| Command           | What it does                                   |
| ----------------- | ---------------------------------------------- |
| `pnpm dev`        | Run the API with auto-reload                   |
| `pnpm build`      | Compile TypeScript to `dist/`                  |
| `pnpm start`      | Run the compiled build                         |
| `pnpm test`       | Run all tests once                             |
| `pnpm test:watch` | Run tests in watch mode                        |
| `pnpm typecheck`  | Type-check the app and the tests               |
| `pnpm lint`       | Lint with ESLint (`pnpm lint:fix` to auto-fix) |
| `pnpm format`     | Format everything with Prettier                |

## API

Full endpoint details (fields, limits, status codes, error codes, examples) are generated from the code:

- **`/docs`**: interactive API reference (Scalar)
- **`/openapi.json`**: the raw OpenAPI spec. Feed it to a tool like `openapi-typescript` to get frontend types.

### Endpoints at a glance

| Method | Path                            | Auth   | Purpose                                                 |
| ------ | ------------------------------- | ------ | ------------------------------------------------------- |
| GET    | `/health`                       |        | Health check                                            |
| POST   | `/api/auth/register`            |        | Create an account and send a verification email         |
| GET    | `/api/auth/verify-email`        |        | Verify an email from the link (`?token=...`)            |
| POST   | `/api/auth/resend-verification` |        | Send a new verification email                           |
| POST   | `/api/auth/login`               |        | Check email + password, then email a 6-digit login code |
| POST   | `/api/auth/verify-otp`          |        | Exchange the login code for access + refresh tokens     |
| POST   | `/api/auth/resend-otp`          |        | Send a new login code (60 s cooldown)                   |
| POST   | `/api/auth/refresh`             |        | Swap a refresh token for a new token pair               |
| POST   | `/api/auth/logout`              |        | End the current session                                 |
| POST   | `/api/auth/forgot-password`     |        | Email a password reset link                             |
| POST   | `/api/auth/reset-password`      |        | Set a new password from the reset link                  |
| POST   | `/api/auth/change-password`     | Bearer | Change password; logs out every other device            |
| GET    | `/api/auth/me`                  | Bearer | Get the logged-in user's profile                        |

### How auth works

1. **Register** → the user gets a verification link (valid 24 h). Unverified users can't log in.
2. **Login** with email + password → the server emails a 6-digit code (valid 10 min).
3. **Verify OTP** → returns an **access token** (JWT, 15 min) and a **refresh token**. Send `rememberMe: true` here to keep the session for 30 days instead of 1 day.
4. Call protected routes with `Authorization: Bearer <accessToken>`.
5. When the access token expires, call **refresh**. Each refresh token works once; store the new pair. Refreshing doesn't extend the session past its original end.

Safety rules worth knowing:

- 5 wrong login codes lock new logins for 15 minutes, and the user gets an email about it.
- Refresh tokens and reset/verification tokens are stored only as SHA-256 hashes.
- A password reset logs out every device. A password change logs out every device except the current one.
- Forgot-password always returns success, so it can't be used to check which emails exist.
- Emails are matched case-insensitively.

### Rate limits

Counted per IP, in memory (they reset when the server restarts):

| Limiter       | Applies to                                        | Limit                       |
| ------------- | ------------------------------------------------- | --------------------------- |
| General       | every `/api/auth` route                           | 100 requests / 15 min       |
| Brute force   | login, verify-otp, change-password                | 10 failed requests / 15 min |
| Email sending | register, resend-otp, resend-verification, forgot | 10 requests / hour          |

### Errors

Errors are JSON:

```json
{ "message": "Human-readable text", "code": "OTP_LOCKED", "retryAfterSeconds": 840 }
```

`code`, `retryAfterSeconds` and `details` (per-field validation messages) appear only when they apply. Clients should branch on `code`, never on `message`.

## Project structure

```
src/
├── index.ts               # Starts the HTTP server
├── app.ts                 # Express app: middleware, /health, /docs, module routers
├── env.ts                 # Validated environment variables
├── common/
│   ├── errors/            # AppError (status + message + optional code)
│   ├── middlewares/       # validate, requireAuth, requireRole, rate limits, error handling
│   ├── utils/             # jwt, password hashing, tokens/OTP, mailer
│   └── prisma.ts          # Shared Prisma client
├── docs/                  # OpenAPI document and shared components
├── modules/
│   └── auth/              # routes → controller → service, plus zod schemas and OpenAPI paths
└── generated/prisma/      # Generated Prisma client (gitignored)
prisma/
├── schema.prisma          # Database models
└── migrations/            # SQL migrations
tests/                     # Vitest integration tests
docs/
├── frontend-handoff.md    # Screen-by-screen advice for the frontend
└── plans/                 # Design and implementation plans
```

Each feature lives in `src/modules/<name>/` and is mounted in `moduleRouters` in `src/app.ts`. A test (`tests/docs-coverage.test.ts`) fails if a route has no OpenAPI documentation, so new routes need an entry in the module's `*.openapi.ts`.

## Data model

| Model                                          | Purpose                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| `User`                                         | Account with a role: `SUPER_ADMIN`, `COMPANY_OWNER`, `STAFF`, `CUSTOMER` |
| `Session`                                      | One logged-in device (hashed refresh token + expiry)                     |
| `PasswordResetToken`, `EmailVerificationToken` | Single-use, hashed, expiring tokens                                      |
| `Company` → `Brand` → `Store`                  | A company owns brands, a brand has many stores                           |
| `StaffAssignment`                              | Links a staff user to a store as operator, manager or chef               |
| `MenuItem` → `VariantGroup` → `VariantOption`  | Menu items with option groups (e.g. size) and price changes              |

To change the schema, edit `prisma/schema.prisma` and run `pnpm exec prisma migrate dev --name <change>`.

## Testing

Tests hit a real Postgres database, using the settings in `.env.test`.

```bash
docker compose up -d
pnpm test
```

- The test run creates the `servio_test` database if needed and applies migrations.
- As a safety check, tests refuse to run unless the database name ends in `_test`, so they can't wipe your dev data.
- Emails are captured by a fake mailer; nothing is actually sent.
- Test files run one at a time because they share the database.

## CI and code review

- **CI** (`.github/workflows/ci.yml`) runs on every push and pull request: install, Prisma generate, lint, typecheck, build, test. It must pass before merging into `main`. On pushes to `main`, a `deploy` job runs after it passes (see "Deployment").
- **AI review** (`.github/workflows/claude-review.yml`): comment `@claude review` on a pull request to get an automated review. It's optional and doesn't block merging. Pull requests from forks are skipped.
- **Dependabot** opens pull requests for dependency and GitHub Actions updates.

## Deployment

The API is live at <https://servio-be-lt5w.onrender.com> (the plain `servio-be` name was taken, so Render added a suffix). It runs on a Render free web service (Singapore), with a Neon free Postgres 16 database (Singapore, direct connection) and the Brevo HTTP API for email.

How a deploy happens:

1. Merge a pull request into `main`.
2. CI runs the "Lint, typecheck, build & test" job.
3. If it passes, the `deploy` job calls the Render deploy hook (repo secret `RENDER_DEPLOY_HOOK_URL`).
4. Render builds the app (`render.yaml`). The start command runs `prisma migrate deploy`, then starts the app.

Render auto-deploy is off, so deploys only come from the hook. The `deploy` job doesn't wait for Render's result: check Render's logs to see if the build worked.

Roll back or redeploy: in the Render dashboard, use **Manual Deploy** (pick a commit or redeploy the latest), or re-run the `deploy` job in GitHub Actions.

Things to know:

- **Secrets** (`DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `BREVO_API_KEY`, `MAIL_FROM`) live only in the Render dashboard, under Environment. The `sync: false` values in `render.yaml` are asked for only when the Blueprint is first created, so a new secret added later must be set by hand in the dashboard.
- **Cold starts:** the free tier sleeps after about 15 minutes idle. The first request after that can take 50 s or more.
- **Email links** (`/verify-email?token=...`, `/reset-password?token=...`) point at `FRONTEND_URL`, which is `http://localhost:3000` and has no pages yet. Until the frontend exists, testers copy the token from the email and call the API from `/docs`.
- **Spam:** mail from the Gmail sender may land in spam until we own a domain.
- **Brevo key expiry:** the API key expires after 1 year, or 90 days unused. Make a new one in Brevo and update `BREVO_API_KEY` in Render.

## License

ISC (as declared in `package.json`).
