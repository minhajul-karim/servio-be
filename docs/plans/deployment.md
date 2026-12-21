# Deployment plan

Status: all 6 steps done (2026-11-28); live at https://servio-be-lt5w.onrender.com

Goal: every merge to `main` that passes CI deploys the backend to a public URL, so the frontend can be built against it. The docs at `<url>/docs` update with each deploy because the app serves them itself.

Constraint: the user has no international credit or debit card, so every service must sign up without one.

Branches: the README goes in its own PR first (`docs/readme`). Deployment work then goes on `feat/deploy`, created from `main`.

---

## Decision 1: where does it run?

|                | A. Render free web service + Neon free Postgres  | B. Paid VPS from a local provider (~$5/month) | C. Own PC + Cloudflare Tunnel |
| -------------- | ------------------------------------------------ | --------------------------------------------- | ----------------------------- |
| Cost / card    | Free, no card                                    | Paid, local payment                           | Free                          |
| Effort         | Low: no server to maintain                       | High: security, HTTPS, updates                | Medium                        |
| Uptime         | Sleeps after 15 min idle, ~1 min wake-up         | Always on                                     | Only while the PC is on       |
| Email (SMTP)   | Blocked on free tier, must use an HTTP email API | Works                                         | Works                         |
| Long-term cost | Move to paid tier or VPS when real users arrive  | Ongoing monthly bill + upkeep                 | Not usable for real users     |

**Picked A (user, 2026-11-28).** Free, no card, no server upkeep. B costs money and ops work too early. C goes down with the PC. Also rejected: Oracle Always Free (needs a card in the user's name), Fly.io (no free tier), Railway ($1/month credit is too small), Koyeb (reportedly needs a card since 2026). Render's own free Postgres is deleted after 30 days, so the database is on Neon (1 GB, no expiry).

## Decision 2: which region?

|         | A. Singapore                             | B. Frankfurt     | C. US (Oregon/Virginia) |
| ------- | ---------------------------------------- | ---------------- | ----------------------- |
| Latency | Lowest from Bangladesh and South/SE Asia | Best for Europe  | Far from South Asia     |

**Picked A (user, 2026-11-28).** The user is in Bangladesh. Render and Neon both offer Singapore, so server and database sit in the same region. Changing later means recreating both and moving data.

## Decision 3: how do emails get sent?

Render free blocks outbound ports 25, 465 and 587, so Gmail over SMTP stops working.

|            | A. Brevo HTTP API (plain `fetch`)      | B. Gmail API over HTTPS (OAuth)                | C. Resend HTTP API                          |
| ---------- | -------------------------------------- | ---------------------------------------------- | ------------------------------------------- |
| Free limit | 300 emails/day                         | Gmail's normal limits                          | 3,000/month                                 |
| Sender     | Any verified address, no domain needed | The Gmail account                              | Needs an owned domain to email other people |
| Effort     | Low: one API key, one `fetch` call     | High: OAuth app, consent screen, refresh token | Low, but blocked without a domain           |

**Picked A (user, 2026-11-28).** Works without a domain and is one HTTP call. B needs an OAuth setup with tokens that can expire. C can't email real users until we buy a domain.

## Decision 4: Brevo everywhere, or only in production?

|           | A. Brevo everywhere                   | B. Gmail locally, Brevo in production      | C. Console output locally, Brevo in production |
| --------- | ------------------------------------- | ------------------------------------------ | ---------------------------------------------- |
| Code      | One path                              | Two paths + a switch                       | Two paths + a switch                           |
| Testing   | Local runs exactly what prod runs     | Brevo path only exercised once deployed    | Same as B                                      |
| Local dev | Needs a Brevo key                     | Current `.env` keeps working               | No key needed                                  |

**Picked A (user, 2026-11-28).** Simplest code, and local dev tests the production path. 300 emails/day is plenty.

## Decision 5: what triggers a deploy?

|                      | A. GitHub Actions `deploy` job calls a Render deploy hook | B. Render's "deploy after CI checks pass" setting | C. Render deploys every push to `main` |
| -------------------- | --------------------------------------------------------- | ------------------------------------------------- | -------------------------------------- |
| Waits for CI         | Yes (`needs: quality-gate`)                               | Yes                                               | No: broken code can deploy             |
| Visible in GitHub    | Yes, next to the CI run                                   | Only on Render                                    | Only on Render                         |
| Switching host later | Swap one step                                             | Render-only                                       | Render-only                            |
| Secrets              | One (`RENDER_DEPLOY_HOOK_URL`)                            | None                                              | None                                   |

**Picked A (user, 2026-11-28).** Matches the CI decision ("future `deploy` job needs quality-gate, main only") and keeps the pipeline in one place. B hides the step in Render. C skips CI.

## Decision 6: when do migrations run?

|                      | A. In the start command: `prisma migrate deploy && node dist/index.js` | B. A step in the GitHub deploy job, before the hook | C. Render pre-deploy command |
| -------------------- | ---------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------- |
| Free                 | Yes                                                                    | Yes                                                 | No, paid only                |
| DB ahead of code     | Never: runs only once the new build succeeded                          | Yes, if the Render build fails after migrating      | Never                        |
| Old code on new DB   | Seconds                                                                | Whole Render build (~2–3 min)                       | Seconds                      |
| Prod DB password     | Only on Render                                                         | Also in GitHub                                      | Only on Render               |
| Cost                 | ~2 s added to each wake-up from sleep                                  | None                                                | None                         |

**Picked A (user, 2026-11-28).** It's the free stand-in for the industry-standard "release step" (Heroku release phase, Render pre-deploy, a Kubernetes migration job): migrate on the hosting side, right before the new code goes live. B can leave the database ahead of the code and copies the prod password into GitHub. C is paid. A failed migration means the new version doesn't start and Render keeps the old one live. Write migrations so old code still works on the new schema (add first, remove in a later release).

## Decision 7: email links before the frontend exists

Links are built from `FRONTEND_URL` (`/verify-email`, `/reset-password`), and those pages don't exist yet, so nobody could click through and verify.

|        | A. Point `FRONTEND_URL` at the backend for now | B. New `EMAIL_LINK_BASE_URL` setting | C. Leave as is; testers paste the token into `/docs` |
| ------ | ---------------------------------------------- | ------------------------------------ | ---------------------------------------------------- |
| Code   | None, but CORS would block localhost frontends | New env var + code change            | None                                                 |
| Later  | Must change back                               | Extra setting forever                | Links work once the frontend has the pages           |

**Picked C (user, 2026-11-28).** Temporary, no code change. Testers copy the token from the email and call `GET /api/auth/verify-email` (or `reset-password`) from the `/docs` page.

## Decision 8: database connection type

|          | A. Neon direct connection                         | B. Neon pooled connection (PgBouncer)                    |
| -------- | ------------------------------------------------- | -------------------------------------------------------- |
| Fits     | One long-running server with its own `pg` pool    | Many server copies or serverless functions               |
| Prisma   | Migrations work                                   | Migrations need a second, direct URL anyway (locks)      |

**Picked A (user, 2026-11-28).** One server keeps at most ~10 connections through the `pg` pool, which already queues and reuses them. Switch to pooled if we ever run many copies.

## Decision 9: `NODE_ENV` on Render

|        | A. `NODE_ENV=production`, build with `pnpm install --prod=false` | B. Leave `NODE_ENV` unset                              |
| ------ | ---------------------------------------------------------------- | ------------------------------------------------------ |
| Effect | Libraries run in production mode (e.g. Express hides error details) | Libraries behave as in development                  |
| Build  | `--prod=false` keeps dev tools (TypeScript) the build needs      | Works, but isn't a standard production setup           |

**Picked A (user, 2026-11-28).** The standard production label. Without `--prod=false`, `pnpm install` would skip TypeScript and the build would fail.

## Decision 10: order of the first deploy

Render deploys `main` as soon as the service is created, and the deploy job needs Render's hook URL, so each depends on the other.

|        | A. Neon + Brevo, merge PR, then create Render from `main`, then add the hook secret and re-run the job | B. Create all accounts first, accept a failed first Render deploy |
| ------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Fails  | The deploy job once, with "RENDER_DEPLOY_HOOK_URL secret is not set"                                   | Render's first deploy (old Gmail code on `main`)                   |

**Picked A (user, 2026-11-28).** Every real deploy runs the new code, and the one failure has a clear message.

## Smaller choices (approved by user, 2026-11-28)

- `TRUST_PROXY=1`: Render runs one proxy in front of the app, so rate limits see real user IPs.
- Render service name `servio-be` (URL `servio-be.onrender.com`). If taken, ask the user for a fallback.
- CORS stays on `FRONTEND_URL=http://localhost:3000` for now.
- No keep-awake pinging. Accept the cold start; revisit if it slows frontend work.
- Brevo sender is the user's Gmail address. Mail may land in spam until we own a domain.
- Mailer gives up after 10 s (`AbortSignal.timeout(10_000)`) and throws on any non-2xx reply, so the existing `EMAIL_SEND_FAILED` handling kicks in.
- A small mailer test with `fetch` replaced by a fake that records the request.
- The deploy job only triggers Render and doesn't wait for the result. Failures show in Render's logs.
- Health check stays `/health` (doesn't touch the DB).
- Settings in a `render.yaml` blueprint; secret values only in Render's dashboard.
- Docs `servers: [{ url: "/" }]` already points "Try it" at whatever host serves the page; no change.

---

## Steps

### Step 1: replace the Gmail mailer with Brevo (implementer)

- `src/common/utils/mailer.ts`: `fetch` POST to `https://api.brevo.com/v3/smtp/email`, header `api-key`, JSON `{ sender: { email: MAIL_FROM }, to: [{ email }], subject, htmlContent }`, `signal: AbortSignal.timeout(10_000)`. Throw on non-2xx. Keep `sendMail(to, subject, html): Promise<void>`.
- `src/env.ts`: replace `GMAIL_USER`, `GMAIL_APP_PASSWORD` with `BREVO_API_KEY` (string, min 1) and `MAIL_FROM` (email).
- Update `.env.example`, `.env.test`, and the README env table.
- Remove `nodemailer` and `@types/nodemailer`.
- Add a mailer unit test with a faked `fetch`: correct URL/headers/body, throws on non-2xx.
- Verify: `pnpm lint`, `pnpm typecheck`, `pnpm test`. Then with a real Brevo key in `.env`, register locally and receive the email.

### Step 2: add the Render blueprint (implementer)

- `render.yaml`: one free `web` service named `servio-be`, Node runtime, region `singapore`, branch `main`, `autoDeploy: false`, `healthCheckPath: /health`.
  - Build: `corepack pnpm install --frozen-lockfile --prod=false && corepack pnpm exec prisma generate && corepack pnpm build`
  - Start: `corepack pnpm exec prisma migrate deploy && corepack pnpm start`
  - Not `corepack enable`: Render's `/usr/bin` is read-only, so it fails with EROFS (fixed 2026-12-21, PR #16).
  - Env vars: `NODE_ENV=production`, `TRUST_PROXY=1`, `NODE_VERSION` matched to `.nvmrc` if Render doesn't read it, and `sync: false` entries for `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `BREVO_API_KEY`, `MAIL_FROM`.
- Verify locally: run the build and start commands from a clean `dist/` with `NODE_ENV=production` against the Docker DB.

### Step 3: add the deploy job to CI (implementer)

- `.github/workflows/ci.yml`: job `deploy`, `needs: quality-gate`, only on `push` to `main`. One step: `curl -fsS -X POST "$RENDER_DEPLOY_HOOK_URL"` from repo secret `RENDER_DEPLOY_HOOK_URL`.
- Verify: `actionlint` if available; the job is skipped on PRs and other branches.

### Step 4: create the accounts and connect them (user, with Claude guiding)

1. **Neon:** sign up with GitHub, create project `servio` in Singapore, copy the direct connection string.
2. **Brevo:** sign up, verify the sender address, create an API key.
3. **Render:** sign up with GitHub, create a Blueprint from the repo, paste the secret values. Claude generates a random 64-character `JWT_SECRET`.
4. Copy the Render deploy hook URL. Claude saves it as GitHub secret `RENDER_DEPLOY_HOOK_URL` via `gh secret set`.

### Step 5: first deploy and live check (main session)

- User merges `feat/deploy` in the GitHub UI. Watch the `deploy` job and the Render log.
- Check `<url>/health`, `<url>/docs`, `<url>/openapi.json`.
- Full auth flow against production via `/docs`: register, verify email (paste the token), login, OTP, `/me`, refresh, logout.

### Step 6: docs (implementer)

- README: live docs URL, a "Deployment" section (merge → CI → deploy, where env vars live, cold starts), updated env table.
- `docs/frontend-handoff.md`: base URL, cold-start note, email-link note.

## Frontend impact

- Base URL: `https://servio-be.onrender.com` (or the fallback name). Docs at `/docs`, spec at `/openapi.json`.
- The first request after ~15 min idle can take about a minute. Show a loading state and use a timeout of at least 60 s instead of treating it as an error.
- CORS allows only `FRONTEND_URL` (`http://localhost:3000` for now). Run the frontend dev server on port 3000, or ask for the value to change.
- Email links point to `/verify-email?token=…` and `/reset-password?token=…` on the frontend. Build those pages to read `token` and call the API.
- Emails may land in spam until we have a domain.
