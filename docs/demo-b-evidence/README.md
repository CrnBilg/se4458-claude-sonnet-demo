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

## Videos

Both recordings are in this folder. They are compressed copies (H.264, 1280x720, 30 fps, RF 28)
of the original screen recordings, which were 116.6 MB and 284.6 MB and too large for GitHub.
Duration and frame count match the originals; the originals have a silent audio track.

| File | Size | SHA-256 (first 16 chars) |
|---|---|---|
| `10_Demo_B_Claude_Code_Live_Development.mp4` | 2.15 MB | `4E1B18DCFECC15DB` |
| `11_Demo_B_Manual_API_Verification.mp4` | 4.68 MB | `A8FEE06DEF36E2BC` |

SHA-256 of the original files (not in this repository): `68CE0C510341C603` (live development) and `C57937F52937F571` (manual API verification).

## Notes

- Screenshots were checked for e-mail addresses, keys and tokens before adding them; none are visible.
- The videos have not been reviewed for personal data yet.
- A human diff review is still open in [`demo-b/README.md`](../../demo-b/README.md).
