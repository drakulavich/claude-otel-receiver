<h1 align="center">claude-otel-receiver</h1>

<p align="center">
  <a href="https://github.com/drakulavich/claude-otel-receiver/actions/workflows/test.yml"><img src="https://github.com/drakulavich/claude-otel-receiver/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://bun.sh"><img src="https://img.shields.io/badge/runtime-Bun-f9f1e1?logo=bun" alt="Bun"></a>
</p>

<p align="center"><b>See which of your Claude Code hooks, skills and settings help and which get in the way.</b><br>Claude Code's OpenTelemetry events go to a file on your machine, and once a week you compare them with the week before.</p>

- **Catches what you don't notice** — calls refused by your hooks or by auto mode, failed tool calls, sessions resumed after the cache went cold
- **Keeps only what it needs** — a fixed list of fields per event, so your email, commands and file paths never reach the disk
- **Small** — two files, about 150 lines of TypeScript, no dependencies beyond [Bun](https://bun.sh), no Docker, no dashboard

## Quick start

Point Claude Code at the receiver in the `env` block of `~/.claude/settings.json`:

```json
"env": {
  "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
  "OTEL_LOGS_EXPORTER": "otlp",
  "OTEL_METRICS_EXPORTER": "none",
  "OTEL_EXPORTER_OTLP_LOGS_PROTOCOL": "http/json",
  "OTEL_EXPORTER_OTLP_LOGS_ENDPOINT": "http://127.0.0.1:4318/v1/logs"
}
```

Clone and start the receiver, and keep it running:

```sh
git clone https://github.com/drakulavich/claude-otel-receiver && cd claude-otel-receiver
bun receiver.ts
```

It listens on `127.0.0.1:4318` only and appends to one file a day in `~/.local/state/claude-otel/`. If it is down, Claude Code works as before and the events are lost.

Once a week:

```sh
bun week.ts
```

```txt
2026-12-11 to 2026-12-17, the week before in brackets
cost at API prices: $… ($…)
refused with no auto mode verdict: … (…); blocked by auto mode: … (…)
denied by hooks: Bash …, Read … (…)
requests after a pause over 60 min: …, $… (…, $…)
costliest sessions: …
```

A number that jumps is a reason to read the session transcripts behind it: the events say what happened, the transcripts say why.

## What is kept

Four kinds of event, each with a fixed list of fields:

- `api_request`: model, cost, tokens, cache writes, `skill.name`, `agent.name`
- `skill_activated`: the skill and what triggered it
- `tool_result`, failed calls only: tool and error type
- `tool_decision`, refused calls only: tool, who refused it (`hook`, `config`, `user_reject`) and the auto mode verdict

Everything else is dropped, including your account email and, with `OTEL_LOG_TOOL_DETAILS=1`, the commands and file paths. That flag is still worth setting: without it your own skills appear as `custom_skill`.

Every variable and event is described in the [Claude Code monitoring docs](https://code.claude.com/docs/en/monitoring-usage).

## Test

```sh
bun install
bun test
bun check
bun run lint
```

The receiver test replays events that Claude Code 2.1.334 exported, with account values replaced.

## License

MIT
