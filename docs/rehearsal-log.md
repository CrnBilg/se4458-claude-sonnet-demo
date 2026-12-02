# Rehearsal log

Fill in after every run. This is also our evidence for the slide "what we observed".

| Date | Who | Account (1 or 2) | Demo | Duration | Result | Problems / fixes | Recorded? |
|---|---|---|---|---|---|---|---|
| 2026-11-16 | Yasmin | - | A | ~7 min 7 sec | Sonnet 5.5. 10/10 tests passed. Swagger verified 200, 201, 400, 404 and 204. GET /todos/1 returned 404 after deletion. | One Claude run. The initial test command failed on Node 24. Changed the test script to use a glob and reran successfully. | Screenshots |
| 2026-11-16 | Yasmin | - | A (service refactor) | - | Commit 73dee6b. Reran npm test locally: 10/10 passed. Claude smoke check: Swagger returned 200 and GET /todos returned []. | Separated HTTP routes, Todo logic and JSON storage into three files. | - |
| 2026-11-19 | Ceren | Pro (Ceren) | B | ~54 sec (from session timestamps) | Sonnet 5.5. 17/17 tests passed. Pagination, priority field and filter, openapi.json, app/README.md. Verified by us: page=2&limit=2 with X-Total-Count, limit=1000 gives 400, invalid priority gives 400, priority+completed filter, old record reads as normal and the data file is unchanged. | One Claude run, no problems. Diff review by a human still open. Code on branch demo-b-live (commit 3b3d760, local only). | No (planned 24 Nov) |
| 2026-12-01 | Yasmin | Pro | B (independent rehearsal on `demo-b-rehearsal`) | 1 min 42 sec (Claude run) | Sonnet 5.5. Baseline 10/10 tests passed; after the change 15/15 passed, 0 failed. Pagination, priority field and filter, openapi.json, app/README.md. Old-format record without priority reads as normal and the data file is not rewritten. Verified by us with our own `npm test` runs, `git diff --stat` (4 files changed, 174 insertions, 8 deletions) and a server start on port 3000. | A shell command failed on quoting; Claude recovered on its own by switching to the file tools, and nothing had been changed by the failed attempt. Claude did not inspect Swagger UI visually. Evidence is consistent with development commit `169f9b990332e515f51b60d36fdd007995caae05` (recorded on the working tree on 2026-12-01, committed 2026-12-02 01:32 +03:00; not byte-compared). Video review limited to sampled frames; a session-directory identifier and the local user name are visible in video 10 (see evidence README). Human diff review completed on 2026-12-02 for commit `169f9b990332e515f51b60d36fdd007995caae05` on `demo-b-rehearsal` only. | Yes: 9 screenshots in `docs/demo-b-evidence/`; 2 originals (local only); compressed copies on branch `demo-b-videos` |

## Environment checks

| Check | Ceren laptop | Yasmin laptop |
|---|---|---|
| `node -v` ≥ 22.18 | | |
| `git --version` works | | |
| `/status` shows Pro login, no API key | | |
| `$env:ANTHROPIC_API_KEY` is empty | | |
| Repo cloned, on `main`, can push | | |
| `npm install` works in `app/` after Demo A | | |

## Usage limit notes

Pro limits are shared between Claude chat and Claude Code and use a rolling session window plus a weekly cap.
Write down when a limit message appeared so the final rehearsal can be planned around it.

| Date/time | Account | Limit message? | What we were doing |
|---|---|---|---|
| | | | |
