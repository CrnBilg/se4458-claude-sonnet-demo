# Demo B rehearsal evidence

Evidence from the Demo B rehearsal on branch `demo-b-rehearsal`. In Demo B, Claude Code
(Sonnet 5.5, Claude Pro login, no API key set) changes the existing Todo API from Demo A.
The prompt is in [`demo-b/README.md`](../../demo-b/README.md).

## Evidence scope

All evidence in this folder was recorded during the Demo B rehearsal on branch
`demo-b-rehearsal` and is consistent with development commit
`169f9b990332e515f51b60d36fdd007995caae05`.

- The recordings were made on the working tree on 2026-12-01 (Claude's run finished at 22:43
  local time). The commit was created later, on 2026-12-02 at 01:32 (+03:00).
- The numbers shown in the recordings match the commit: 4 tracked files, +174 / -8
  (tests +107, `openapi.json` +29/-2, `todoService.js` +35/-5, `server.js` +3/-1).
  The new `app/README.md` (+51) is not counted there, so the commit totals 5 files, +225 / -8.
- **Byte-level equality between the recorded working tree and the commit was not verified.**
  The evidence is consistent with the commit, not proven identical to it.
- This is not the `demo-b-live` code (commit `3b3d760`, 17 tests).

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

The original recordings are only available locally (not committed; they are larger than GitHub's
100 MB per-file limit). Compressed copies are on the `demo-b-videos` branch (these links work only
while that branch exists; its `app/` code is the `demo-b-live` code, not commit `169f9b9`):

- [`10_Demo_B_Claude_Code_Live_Development.mp4`](https://github.com/CrnBilg/se4458-claude-sonnet-demo/blob/demo-b-videos/docs/demo-b-evidence/10_Demo_B_Claude_Code_Live_Development.mp4)
- [`11_Demo_B_Manual_API_Verification.mp4`](https://github.com/CrnBilg/se4458-claude-sonnet-demo/blob/demo-b-videos/docs/demo-b-evidence/11_Demo_B_Manual_API_Verification.mp4)

| File | Original size | Compressed size | Compressed resolution | Duration | SHA-256 original / compressed (first 16 chars) |
|---|---|---|---|---|---|
| `10_...Live_Development.mp4` | 116.6 MB | 2.15 MB | 1395x720 | 118.0 s | `68CE0C510341C603` / `4E1B18DCFECC15DB` |
| `11_...Manual_API_Verification.mp4` | 284.6 MB | 4.68 MB | 1419x720 | 298.9 s | `C57937F52937F571` / `A8FEE06DEF36E2BC` |

Original resolutions are 1918x1014 and 1916x972. Compressed durations match the originals.

### Review of the videos (2026-12-02)

The review is **limited to sampled frames**. Originals were sampled about every 5-6 seconds
and the compressed copies at 6 points. **The audio track and the moments between samples were
not reviewed.** No OCR was used.

- **Privacy:** no e-mail address, API key, token, password or system notification was seen in
  the sampled frames. Two items were seen:
  - A temporary Claude Code session directory identifier in command text (video 10, about
    0:55 and 1:44-1:52).
  - The local Windows user name in command paths and PowerShell prompts (video 10, same
    moments; video 11, about 0:40-1:05 and 4:06-4:52).

  The values are not repeated here. Because this repository is public, the compressed copy of
  video 10 on `demo-b-videos` shows them. The decision on masking or removing it is still open.
- **Readability (compressed copies):** terminal text, Swagger response bodies, status codes,
  `x-total-count`, the `curl -i` output, the diff panel and "All 15 tests pass" are readable.
  Small Swagger labels are small but legible.
- **Content check:** video 11 ends with `Get-Content data\todos.json` showing the three
  old-format records without `priority` (about 4:46-4:52).

## Notes

- Screenshots were checked for e-mail addresses, keys and tokens before adding them; none are visible.
- The videos were reviewed for personal data on sampled frames only (see "Review of the videos").
- Human diff review: completed on 2026-12-02 for development commit `169f9b990332e515f51b60d36fdd007995caae05` on `demo-b-rehearsal` only, and recorded in [`demo-b/README.md`](../../demo-b/README.md). It does not cover other commits or branches.
