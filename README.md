# SE 4458 – Assignment 1: Claude Sonnet Coding Model

**Course:** SE 4458 Software Architecture & Design of Modern Large Scale Systems (Yaşar University, Fall 2026)
**Topic:** Claude Sonnet coding model
**Team:** Ceren Bilgenoğlu, Yasmin Malgir
**Presentation date:** 26 November 2026

This repository contains the presentation material and the running code examples for our topic.
In the demos, Claude Code (powered by Claude Sonnet) builds and then changes a small REST API in this repository,
and we verify the result ourselves with tests and a diff.

## What we demonstrate

| Demo | What it shows |
|---|---|
| **A – Build from a short spec** | Claude Code reads a short specification, plans, writes a small Express REST API with Swagger and tests, runs the tests and the server, and fixes its own errors |
| **B – Change request on existing code** | Claude Code reads the code from Demo A and adds pagination and a new field, updates the OpenAPI file and the tests |

| **Extra – same prompt, three models** | A small runner (`realrun/`) gives one prompt to Haiku 5.5, Sonnet 5.5 and Opus 5.5 at the same time in Claude Code, measures time, tokens and cost, and checks every result with automatic tests (see below) |

Both demos produce code in the `app/` folder. The topics match the API Design lecture (REST, status codes, Swagger/OpenAPI, pagination, testing).

## Cost note

Both demos run **locally** and use the team members' existing Claude subscriptions through Claude Code.
No API key is used and no pay-as-you-go API usage is created. (A subscription is not free, but it creates
no additional charge for this project.)

## Repository layout

```
.
├── README.md            this file
├── demo-script.md       step-by-step demo and backup plan (read this before presenting)
├── demo-a/              Demo A: prompt and acceptance checklist
├── demo-b/              Demo B: prompt and acceptance checklist
├── app/                 the application Claude Code builds in the demos (created during Demo A)
├── realrun/             runner that compares Haiku, Sonnet and Opus on the same prompt (see below)
├── docs/                rehearsal log, sources
├── slides/              presentation (add the final .pptx/.pdf here)
└── backup/              backup screen recordings (videos are git-ignored, see backup/README.md)
```

## Three-model comparison runner (`realrun/`)

`realrun/` is a small zero-dependency Node tool. It starts three Claude Code sessions (Haiku 5.5, Sonnet 5.5, Opus 5.5) on the same prompt, each in its own clean copy of the starting code, and measures the time, the tokens and the cost estimate that Claude Code reports. After each session it runs independent checks, so the result does not depend on what the model says about its own work:

- all tests pass, enough new tests were written, no out-of-scope file was touched
- a probe starts the app and sends real HTTP requests (`realrun/lib/scenarios.js` holds the prompts and all checks)

Run it (Windows PowerShell, Claude Code signed in with a Pro account): `cd realrun`, `node server.js`, open http://localhost:4455. The page has three modes:

| Mode | What it shows |
|---|---|
| Simulation | Example data only. It is labelled "SIMULATION" on the screen and is **not** a measurement |
| Real live | Runs the three models for real (uses the Pro usage limit; hard tasks take 2-6 minutes) |
| Replay recording | Shows an earlier real run from `realrun/recordings/` |

`MOCK=1` uses a fake Claude (`realrun/mock/fake-claude.js`) to test the tool without calling any model. `realrun/rescore.js` re-checks an old run with the current checks without calling a model. The runner removes `ANTHROPIC_API_KEY` from the sessions, so the subscription is used and no API charge is created.

**Recordings in `realrun/recordings/` (real runs, 8 December 2026, medium effort):** 1 simple task, 2 medium tasks (the Demo B prompt) and 3 hard tasks (SQLite migration, rollback, race condition). Please read the numbers with care:

- Very few runs (1 / 2 / 3), so they are an indication, not statistics.
- The three models ran at the same time, so durations also depend on network and server load.
- Dollar amounts are Claude Code's own estimates; a Pro subscription is not billed per token.
- The checks were written by us. The two medium runs were scored with a check that was too strict, so do not read their failures as model errors.

## Prerequisites

- Node.js 22.18 or newer (`node -v`)
- Git
- Claude Code, signed in with a **Claude Pro account** (not a Console/API account)

## Before every session (cost safety check)

1. In Claude Code run `/status`. The login source must be your Pro account.
2. In PowerShell run `$env:ANTHROPIC_API_KEY`. It must print nothing. (A set key overrides the subscription and creates API charges.)
3. If Claude Code ever offers to continue with API credits or usage credits after a limit message, **decline**.

## Team

| Person | Responsibility |
|---|---|
| Ceren | Repository, demo environment on the presenting laptop, Demo B rehearsal, architecture slides |
| Yasmin | Demo A rehearsal (own branch `demo-a`), theory slides, comparison slide |
| Both | Slides review, rehearsals, backup recordings, Moodle upload |

## Moodle submission checklist

- [ ] Presentation file in `slides/` (with the public GitHub link on the title slide)
- [ ] Public GitHub repository link works without login
- [ ] Code uploaded to Moodle (online.yasar.edu.tr) as required by the assignment PDF
- [ ] No secrets in the repository (`.env`, keys, tokens)

## References

See [docs/sources.md](docs/sources.md).
