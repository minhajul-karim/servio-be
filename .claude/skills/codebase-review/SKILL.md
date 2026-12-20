---
name: codebase-review
description: Deep backend review of a servio-be pull request before the human merge. Use when the user says "/codebase-review", "review this PR", "review before merge", or asks for a security/quality pass on the open PR (including Dependabot PRs). Reviews the pushed head of the current branch against main, then (after one yes) posts a PR comment and sets the `codebase-review` commit status.
---

# Codebase review (servio-be, pull request)

The review runs in the read-only `codebase-reviewer` agent (Opus), so this session's context stays small. This skill checks preconditions, launches the agent, shows the result, and (only after the user says yes) posts the comment and status.

## 0. Preconditions

Refuse with a one-line reason if any fails:

- Run `git fetch origin main` first; every range uses `origin/main...HEAD`.
- An open PR exists for the current branch: `gh pr view --json number,headRefOid,url,state`, and `state` is `OPEN`.
- Working tree clean: `git status --porcelain` prints nothing.
- Branch fully pushed: `git rev-parse HEAD` equals the PR's `headRefOid`, and `git status -sb` shows no `ahead`.

Only the pushed HEAD is reviewed. Range: `origin/main...HEAD`.

## 1. Launch the reviewer

Launch the `codebase-reviewer` agent with a self-contained brief (it has no memory of this chat):

- PR number and url, head SHA, range `origin/main...HEAD`.
- It writes no files. Tell it to return, as its final message, the `=== REPORT ===`, `=== PR SUMMARY ===` and `=== LINE COMMENTS ===` parts plus the `Open High findings: N` line, as its instructions define.
- Read `.claude/skills/codebase-review/checklist.md` first; it is the rule list.
- Also apply a `/security-review` style focus: injection, authz, secrets, unsafe deserialisation, SSRF, dependency risk.
- Read-only; it never posts anything.

## 2. Show the result

Scratch folder: the session scratchpad if one is given, else `/tmp/codebase-review`. Save the agent's parts yourself: the report to `<scratch>/report.md` and the PR summary to `<scratch>/summary.md`. Show the user the summary and the report path. Do not paste the full report. Follow-ups ("recheck finding 3", "why High?") go to the same agent with SendMessage.

## 3. Ask once, then post

Ask the user a single question, listing exactly what will happen:

1. Post the summary as a normal PR comment.
2. Post every Medium/Low finding as a line comment inside ONE pull-request review, so "require conversation resolution" counts them.
3. Set commit status `codebase-review` on the head SHA: `success` only with zero open High/Critical findings, else `failure`.

Only after a clear yes, write `<scratch>/review.json` and `<scratch>/status.json` from the agent's reply (this session writes them, not the agent), then run these. If the user declines, post nothing.

Summary comment (note its url from the output):

```bash
gh pr comment <number> --body-file <scratch>/summary.md
```

Review with line comments (`comments[]` items are `{"path": "...", "line": <n>, "side": "RIGHT", "body": "..."}`). A usable line is a line inside a diff hunk of the PR (an added or context line, RIGHT side). `line` is the line number in the file at the head commit (as `grep -n` / Read shows it), never a position in the `gh pr diff` output. Check each against `gh pr diff`; every finding without a usable line goes in the review `body` instead, because one out-of-diff comment makes GitHub reject the whole review with 422:

```bash
gh api repos/{owner}/{repo}/pulls/<number>/reviews --input <scratch>/review.json
```

where the JSON is `{"commit_id": "<head sha>", "event": "COMMENT", "body": "<review intro + findings without a line>", "comments": [...]}`.

Status: write `<scratch>/status.json` as `{"state": "success|failure", "context": "codebase-review", "description": "<=140 chars", "target_url": "<comment url>"}` (never paste model text into the shell), then:

```bash
gh api repos/{owner}/{repo}/statuses/<sha> --input <scratch>/status.json
```

## 4. Hard rules

- Never fix findings automatically. Offer to fix them afterwards through the normal plan and implementer workflow.
- Never commit, stage, push or merge.
- A new push changes the head SHA, so it needs a fresh review (the status is per SHA).
- Dependabot PRs need a review too.
- The report stays in scratch; never commit it.
- The agent's read-only limit is enforced by its instructions only: it has no Write/Edit tool, but Bash could still write, so check `git status --porcelain` is still clean after it runs.
- Never review inline yourself. If the agent is unavailable, say so and stop.
