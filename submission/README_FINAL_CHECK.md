# Fresh-clone test of the README, 31 December 2026

We cloned the repository from GitHub into an **empty folder** and followed `README.md` and `docs/Setup.md` word for word. Computer: Windows 11, Node.js 24.19, pnpm 9.15.9. Commit `9f427e9`. Times are Indian time, 04:57 to 05:02.

## Path 1: look at the code and run the tests (no account)

| Step | Result | Time |
|---|---|---|
| `git clone` | done | 15 s |
| `pnpm install` | done, exit code 0 | 24 s |
| `pnpm lint && pnpm typecheck && pnpm test` | no findings, **498 tests passed in 37 files**, 0 failed, 0 skipped | 36 s |

There was no `.env.local` in the folder, so these checks need no secret. The README says "about 3 minutes". We needed 75 seconds, with many packages already on this computer.

## Path 2: run the website

| Step | Result | Time |
|---|---|---|
| Create a Supabase project, `gen-secrets.mjs`, `bootstrap.sql` | **Not repeated.** The free plan allows two projects, and both exist. We used the settings of the team's project instead (path A in `docs/Setup.md`) and deleted them from the copy afterwards | |
| `pnpm db:push` | "database is up to date", all 19 migrations known | 1 s |
| `pnpm directory` | 369 wards, 13 offices | 2 s |
| `pnpm seed` | 1,500 cases, demo persons, flags | 28 s |
| `pnpm real-data` | 1,316,505 rows read. The table it writes is the same as the one in the repository, byte for byte | 23 s |
| `pnpm dev` | first page after 20 s. `/`, `/scoreboard`, `/patterns`, `/metrics`, `/call`, `/login` and `/api/health` answer 200 | 20 s |
| Sign in as Asha, OFF-014, SUP-02 and Admin | all four work | 15 s |

## What broke, and what we changed

| Found | Fixed |
|---|---|
| `docs/Setup.md` said that `pnpm eval --split test` fills `/metrics`. It only prints. Somebody with a new project would have seen an empty page | The guide now has the two commands with `--store` |

## Not verified

- Path 2 with a **new** Supabase project. The migrations run from zero in every test run, on an in-memory Postgres. The two steps in the Supabase dashboard were done once, on 29 December.
- Other systems than Windows. The GitHub checks run on Linux, see `docs/FINAL_CHECK.md`.
