REAL RUNNER - SETUP (Windows, PowerShell)

You need: Node.js 20+, git, and an up-to-date Claude Code ("claude" opens in the terminal, signed in with your own account).

1) Put this folder (realrun) inside the project:  se4458-claude-sonnet-demo\realrun
2) PowerShell:
     cd se4458-claude-sonnet-demo\realrun
     node server.js
3) Open http://localhost:4455 -> "Real live" -> pick a scenario and effort level -> "Run all three for real".
   The first run does npm install, so it takes a few minutes.
4) Each result is saved in recordings\ as JSON. "Replay recording" shows it again.

Language: the button at the top right switches between English and Turkish (English by default).
Effort levels: low, medium, high, xhigh, max. The buttons apply to all models; each panel can differ.
Limits by level: low-medium 15 min / $3, high 20 min / $3, xhigh 30 min / $6, max 45 min / $10.
Optional settings: $env:EFFORT  $env:MAX_BUDGET_USD  $env:RUN_TIMEOUT_MIN  $env:BASE_REF
If a model ID is not recognised: $env:MODEL_HAIKU="haiku" ; $env:MODEL_SONNET="sonnet" ; $env:MODEL_OPUS="opus"
Fake test run (does not call Claude): $env:MOCK="1"
