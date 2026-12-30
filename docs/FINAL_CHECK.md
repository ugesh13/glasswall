# Final check, 31 Dec 2026

The evidence for the submitted version. Every line was run on 31 Dec 2026 by Claude Code unless it says otherwise. Times are Indian time.

## 1. The way back

| What | Value |
|---|---|
| Good version before this work | `8c8961a2-d2c0-4091-82bb-fec5a1654339`, deployed 31 Dec 01:11 |
| Commit of that version | `42d7d3c`, tag `pre-final` |
| Go back to it | `pnpm exec wrangler rollback 8c8961a2-d2c0-4091-82bb-fec5a1654339 --name glasswall -m "back to pre-final" -y` |
| Was the command tried? | Yes, 03:46. We rolled back to the version that was already live, so nobody saw a change. Answer: `SUCCESS Worker Version 8c8961a2… 100%`. The site answered 200 afterwards |

A rollback changes only the code. Migrations stay in the database. 0018 and later only add things, so the old code still works with them.

## 2. Before the work started (03:50)

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | no findings |
| `pnpm test` | 405 passed, 0 failed, 0 skipped, 28 files |
| `pnpm audit` | no known vulnerabilities |
