import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "./receiver";

// Ten real events Claude Code 2.1.334 exported over OTLP http/json with OTEL_LOG_TOOL_DETAILS=1, account values and paths replaced.
const fixture = await Bun.file(join(import.meta.dir, "fixtures/otel-logs-2.1.334.json")).text();
const dir = mkdtempSync(join(tmpdir(), "otel-receiver-"));
const server = serve(0, dir);
afterAll(() => {
  void server.stop(true);
  rmSync(dir, { recursive: true, force: true });
});

test("a logs export keeps only the signals, each with its own fields", async () => {
  const res = await fetch(`http://127.0.0.1:${server.port}/v1/logs`, { method: "POST", body: fixture });
  expect(res.status).toBe(200);

  const files = readdirSync(dir);
  expect(files).toEqual([`${new Date().toLocaleDateString("sv")}.jsonl`]);
  const lines = readFileSync(join(dir, files[0]!), "utf8")
    .trim()
    .split("\n")
    .map((l): unknown => JSON.parse(l));

  const ids = { "session.id": "11111111-1111-4111-8111-111111111111", "prompt.id": "44444444-4444-4444-8444-444444444444", "service.version": "2.1.334" };
  expect(lines).toEqual([
    { ...ids, "event.name": "tool_result", "event.timestamp": "2026-12-02T15:34:39.082Z", tool_name: "Bash", error_type: "ShellError", duration_ms: "47" },
    { ...ids, "event.name": "tool_decision", "event.timestamp": "2026-12-02T15:34:40.357Z", tool_name: "Bash", source: "hook", permission_mode: "auto" },
    {
      ...ids,
      "event.name": "skill_activated",
      "event.timestamp": "2026-12-02T15:34:42.425Z",
      "skill.name": "why-how-what",
      invocation_trigger: "nested-skill",
      "skill.source": "userSettings",
    },
    {
      ...ids,
      "event.name": "api_request",
      "event.timestamp": "2026-12-02T15:34:44.788Z",
      model: "claude-haiku-5-5",
      query_source: "sdk",
      "skill.name": "why-how-what",
      effort: "medium",
      cost_usd: 0.00103272,
      input_tokens: 2,
      output_tokens: 251,
      cache_read_tokens: 51322,
      cache_creation_5m_tokens: 0,
      cache_creation_1h_tokens: 1969,
      duration_ms: 2080,
    },
  ]);
});
