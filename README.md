# claude-otel-receiver

A local receiver for Claude Code's OpenTelemetry events and a weekly comparison over them, about 150 lines of [Bun](https://bun.sh) and no other dependencies.

It answers questions like: did my hooks start refusing more calls this week, how many calls did auto mode refuse with no decision, and how much did coming back to a session after an hour cost.

## Set up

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

Start the receiver and keep it running:

```sh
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
```

The receiver test replays events that Claude Code 2.1.334 exported, with account values replaced.

## License

MIT
