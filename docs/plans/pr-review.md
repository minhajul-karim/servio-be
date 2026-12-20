# PR review setup plan

Status: grilled and approved 2026-12-20; steps 1-4 done 2026-12-20 (step 4: skill+agent+checklist written, Opus-checked; `codebase-review` NOT yet a required check, add it when the PR for this branch is opened)

Next chat needs to know: ruleset has no bypass actors (Opus check suggests maybe adding repo admin bypass, pull_request mode; not decided). CodeQL appearing on a PR is unverified until the first PR is opened. Thread resolution means `@claude review` comments must be resolved before merge.

Goal: nothing loose gets into `main`. Every PR passes free automatic checks that block the merge, and gets a deep backend review (`/codebase-review`) before the human merge.

Branch: `chore/pr-review` from `main` (see Decision 6 for order vs `feat/organization`).

Study page: `/home/minhajul/Desktop/Claude docs/servio/backend/pr-review/study-pr-review.md` (outside the repo; one lesson after each verified step).

## What already exists (checked 2026-12-20)

- Ruleset "Protect main": PR required, no force push, no deletion, required check "Lint, typecheck, build & test" (strict: branch must be up to date). 0 approvals required (solo repo), owner can't bypass.
- Secret scanning + push protection: on. Dependabot security updates: on.
- `@claude review` PR comment: optional AI review, non-blocking (keep as is).
- Missing: code scanning, a gate on vulnerable new packages, a test coverage floor, a backend review skill. The global CLAUDE.md rule "merge after `/codebase-review`" points at a skill this repo doesn't have (it exists only in `topspizza-next`, built for Next.js and direct-to-master pushes).

## Overall approach (picked in chat, 2026-12-20)

| | A. Local review skill | B. Required AI review in CI | C. Standard scanners in CI |
|---|---|---|---|
| Catches | Logic, access-check and migration bugs | Same as A | Known security patterns, vulnerable packages, untested code |
| Enforced | No, run by habit | Yes | Yes |
| Cost | Free | Pro quota on every push | Free (public repo) |
| Reliable | Yes | AI may block by mistake | Yes |

**Pick C + A.** C can't be skipped; A catches what scanners can't ("is this route really super admin only?"). B lost: noisy blocking and quota burn; `@claude review` stays on demand.

---

## Decision 1: which code scanner?

| | A. CodeQL default setup (one GitHub setting) | B. CodeQL advanced setup (workflow file) | C. Semgrep |
|---|---|---|---|
| Effort | Smallest, no file to maintain | A workflow file to keep pinned | New vendor + account |
| Fits CI decisions | Yes, separate from `quality-gate` | Adds a workflow | Adds a vendor |
| Cost | Free on public repos | Free | Free tier |

**Pick A.** GitHub's own scanner, no file to maintain. Merge blocked via a ruleset "code scanning" rule on high/critical alerts. B only adds control we don't need; C adds a vendor.

## Decision 2: how to block vulnerable new packages?

| | A. `actions/dependency-review-action` step in `quality-gate` | B. `pnpm audit` step | C. Dependabot alerts only |
|---|---|---|---|
| What it checks | Only packages this PR adds/changes | Whole tree every run | After merge |
| Blocks merge | Yes (fails on high+) | Yes, but old issues block unrelated PRs | No |
| Fits CI decisions | Step, no new job, no ruleset change | Was rejected in CI grilling | Already on |

**Pick A.** It judges only what the PR changes, runs on PRs only (`if: github.event_name == 'pull_request'`), and lives inside the existing required job.

## Decision 3: test coverage floor?

| | A. `@vitest/coverage-v8` with thresholds, CI fails below | B. Coverage report only | C. None |
|---|---|---|---|
| Stops untested code | Yes | No, only shows it | No |
| Effort | One dev dependency + config | Same | None |
| Long-term | Floor raised as tests grow | Ignored | Gaps grow |

**Pick A.** Threshold number decided in grilling after measuring current coverage in step 3.

## Decision 4: where does the review skill live?

| | A. In this repo: `.claude/skills/codebase-review/` + `.claude/agents/codebase-reviewer.md` | B. User level (`~/.claude/skills/`) | C. No skill; a checklist doc, run `/code-review` + `/security-review` by hand |
|---|---|---|---|
| Versioned with code | Yes | No | Yes |
| Name clash with office | None (project skills are per repo) | Would shadow nothing but mixes projects | None |
| Repeatable | Yes, one command | Yes | Depends on memory |

**Pick A.** The checklist is servio-specific (Prisma migrations, `requireRole`, zod input, `/docs`), so it belongs with the repo. Same name `/codebase-review` makes the global CLAUDE.md rule true here. Shape copied from the office skill: read-only Opus reviewer agent, saved report, never auto-fix.

## Decision 5: how does a review prove it ran before merge?

| | A. Skill posts its summary as a PR comment | B. Report file committed in `docs/reviews/` | C. Honor system |
|---|---|---|---|
| Visible on the PR | Yes | Only in the diff | No |
| Noise in repo | None | A file per PR | None |

**Pick A.** The human merging sees the review on the PR. The full report stays in the scratchpad.

## Decision 6: order vs the organization PR

| | A. Build this first, then run `feat/organization` through it | B. Merge organization first, this after | C. Do both on one branch |
|---|---|---|---|
| Org PR reviewed properly | Yes | No | Yes, but mixed PR |

**Pick A.** The org PR (new admin routes, migration) is exactly what this setup is for.

---

## Steps (implementer, one per run)

1. **CodeQL + ruleset.** `[Opus check]` (ruleset change can lock merging). Enable CodeQL default setup (JavaScript/TypeScript) via `gh api`. Add a `code_scanning` rule to "Protect main" (CodeQL, block on high/critical security alerts and errors). Also turn on "require conversation resolution", so open review comments block merge. Verify: a test PR shows the CodeQL check; ruleset JSON shows the new rules.
   **Learn:** static analysis (SAST), GitHub rulesets, required checks.
2. **Dependency review.** Add a pinned `actions/dependency-review-action` step to `quality-gate` (PRs only, `fail-on-severity: high`). Verify: CI passes on a clean PR.
   **Learn:** supply-chain risk, CI steps vs jobs, action pinning.
3. **Coverage floor.** Add `@vitest/coverage-v8`, a `test:coverage` script, thresholds in `vitest.config.ts`; CI runs `pnpm test:coverage` instead of `pnpm test`. Threshold: measure current coverage, set the floor slightly below it (see defaults). Verify: CI fails when the threshold is raised above actual, passes at the chosen value.
   **Learn:** what coverage measures and what it can't, v8 coverage.
4. **Review skill + agent.** `[Opus check]` (defines the security checklist). `.claude/agents/codebase-reviewer.md` (read-only, Opus), `.claude/skills/codebase-review/SKILL.md` (process) and `.claude/skills/codebase-review/checklist.md` (rules). Process: needs an open PR and a clean, fully pushed branch; range = `main...HEAD`; runs the checklist plus `/security-review` focus; the agent returns the report and summary, this session writes the report to the scratchpad; asks once, then posts the summary as a PR comment (Medium/Low findings as comments) and sets commit status `codebase-review` on the head commit: success only with no open High findings, else failure; never fixes. Then add `codebase-review` as a required status check in "Protect main". Checklist: access checks on every route (`requireAuth` + `requireRole`), zod validation on every input, Prisma errors mapped to 4xx (no 500 leaks), migrations safe (no silent data loss, matches schema), no secrets/logging of tokens, tests for new routes incl. 401/403, routes documented in `/docs`, `docs/frontend-handoff.md` updated, CONTEXT.md terms used.
   **Learn:** what a backend reviewer looks for, OWASP API top risks.
5. **Try it on the org PR.** Merge this setup, rebase `feat/organization` on `main`, open its PR, run `/codebase-review`, fix findings through the implementer. Verify: all required checks green, review comment posted, conversations resolved.
   **Learn:** the full PR flow end to end.

## Frontend impact

None. (`servio-fe` can copy steps 1–3 later.)

## Skipped on purpose

- Required human approvals: solo repo, you can't approve your own PR.
- Blocking AI review in CI (Decision "overall", B).
- License checks, SBOM, container scanning: no containers or redistribution yet.

## Decisions log

| # | Decision | Chosen |
|---|---|---|
| 0 | Overall | Scanners in CI + local review skill (not required AI review in CI). Picked (user, 2026-12-20) |
| 1 | Code scanner | CodeQL default setup + ruleset code-scanning rule; blocks on high/critical security findings (not any, not critical only). Picked (user, 2026-12-20) |
| 1b | Open review comments | Must be resolved before merge (ruleset "require conversation resolution"). Picked (user, 2026-12-20) |
| 2 | Vulnerable packages | dependency-review-action step in `quality-gate`, PRs only, `fail-on-severity: high` (not moderate, not critical only). Picked (user, 2026-12-20) |
| 3 | Coverage | `@vitest/coverage-v8` thresholds, CI fails below. Floor = measured today minus a small margin, raised over time (not fixed 80%, not 100%). Picked (user, 2026-12-20) |
| 4 | Review skill home | Servio repo only: `.claude/skills/codebase-review/` (SKILL.md = process, `checklist.md` = servio backend rules) + `.claude/agents/codebase-reviewer.md`; name `/codebase-review` matches the global CLAUDE.md rule, no clash with the office repo's project skill. Move to `~/.claude` as a global skill only when a second backend repo exists (not global `/pr-review` now, not checklist-doc-only). Picked (user, 2026-12-20) |
| 5 | Proof of review | Skill sets a `codebase-review` commit status on the PR's head commit; "Protect main" requires it, so any new push needs a fresh review. Summary also posted as a PR comment (not comment-only, not a committed report). Picked (user, 2026-12-20) |
| 5b | When review passes | `codebase-review` status = success only with no open High findings; Medium/Low posted as PR comments (must be resolved per 1b). Highs → status failure (not zero findings, not always-pass). Picked (user, 2026-12-20) |
| 7 | Smaller defaults | CodeQL scans JS/TS + GitHub Actions; dependency-review action SHA-pinned, no license checks; coverage floors (lines/statements/functions/branches) = floor(measured) − 2, excluding generated Prisma client, `src/docs`, `tests`, `scripts`; raised by hand; CI runs `pnpm test:coverage` instead of `pnpm test`; reviewer agent on Opus, tools = Read, Grep, Glob, Bash (read-only git/gh by instruction); read-only is enforced by instructions, not by tools; skill reviews pushed HEAD only, refuses on unpushed commits or dirty tree, needs an open PR; asks once before posting comment + status; report in session scratchpad, not committed; Dependabot PRs need `/codebase-review` too; `codebase-review` required check added in step 4 (this PR is its first run); global CLAUDE.md unchanged; `@claude review` unchanged; branch `chore/pr-review` from `main`, org branch rebased in step 5; steps 1 and 4 `[Opus check]`. Picked (user, 2026-12-20) |
| 6 | Order | This setup first, then `feat/organization` PR through it (not merge org first, not one combined PR). Picked (user, 2026-12-20) |
