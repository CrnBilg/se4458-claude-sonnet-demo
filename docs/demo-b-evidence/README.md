# Demo B rehearsal evidence

Evidence from the Demo B rehearsal on branch `demo-b-rehearsal`. In Demo B, Claude Code
(Sonnet 5.5, Claude Pro login, no API key set) changes the existing Todo API from Demo A.
The prompt is in [`demo-b/README.md`](../../demo-b/README.md).

## Requested change

1. Pagination for `GET /todos` (`page`, `limit`, `X-Total-Count` header).
2. New optional `priority` field (`low` | `normal` | `high`, default `normal`).
3. `GET /todos?priority=` filter, combinable with `?completed=` and pagination.
4. Updated `openapi.json`, new tests, and `app/README.md`.

## Result

| Check | Outcome |
|---|---|
| Baseline before the change | 10 / 10 tests pass (screenshot 01) |
| After the change | 15 / 15 tests pass, 0 failed (screenshots 06, 09) |
| Files changed | `app/openapi.json`, `app/server.js`, `app/todoService.js`, `app/test/todos.test.js`; new `app/README.md` (screenshot 05) |
| Diff size | 4 files, 174 insertions, 8 deletions (tracked files) |
| Old-format records (no `priority`) | Read as `normal`; the data file is not rewritten |
| Claude's own run | About 1 min 42 s; one shell command failed on quoting and Claude switched to the file tools (screenshot 03) |
| Claude's note | It did not inspect Swagger UI visually in a browser |

Behaviour to know about: `GET /todos` without parameters now returns at most 10 items,
and `limit` above 50 returns 400.

## Screenshots

| File | What it shows |
|---|---|
| `01_Baseline_10_of_10_Tests.png` | `npm test` before the change: 10 / 10 pass; branch list |
| `02_Claude_Sonnet_Model.png` | Claude Code v2.1.332, Sonnet 5.5, Claude Pro |
| `03_Claude_Automatic_Error_Recovery.png` | A failed shell command, then Claude recovers using file tools |
| `04_Claude_Demo_B_Completion.png` | Claude's final summary and the `openapi.json` diff |
| `05_Git_Diff_And_Branch_Verification.png` | `git status`, `git diff --stat`, `git branch -vv`, API key not set |
| `06_Independent_Test_Results.png` | Our own `npm test` run: 15 / 15 pass |
| `07_Old_Format_Test_Data.png` | Hand-made old-format data file without `priority` |
| `08_Todo_API_Server_Running.png` | Old-format data in place, server started on port 3000 |
| `09_Final_Independent_Test_Results.png` | Final `npm test` run: 15 / 15 pass |

## Videos (not in this repository)

Video recordings are available locally. The sharing method will be decided later.

The two recordings are larger than GitHub's 100 MB per-file limit, so they are not committed.

| File | Size | SHA-256 (first 16 chars) |
|---|---|---|
| `10_Demo_B_Claude_Code_Live_Development.mp4` | 116.6 MB | `68CE0C510341C603` |
| `11_Demo_B_Manual_API_Verification.mp4` | 284.6 MB | `C57937F52937F571` |

## Notes

- Screenshots were checked for e-mail addresses, keys and tokens before adding them; none are visible.
- The videos have not been reviewed for personal data yet.
- A human diff review is still open in [`demo-b/README.md`](../../demo-b/README.md).
