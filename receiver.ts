#!/usr/bin/env bun
import { appendFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

type Event = Record<string, unknown>;

const COMMON = ["event.name", "event.timestamp", "session.id", "prompt.id", "agent_id", "parent_agent_id"];
const SIGNALS: Record<string, { keys: string[]; when?: (e: Event) => boolean }> = {
  api_request: {
    keys: [
      "model",
      "query_source",
      "agent.name",
      "skill.name",
      "effort",
      "cost_usd",
      "input_tokens",
      "output_tokens",
      "cache_read_tokens",
      "cache_creation_5m_tokens",
      "cache_creation_1h_tokens",
      "duration_ms",
    ],
  },
  skill_activated: { keys: ["skill.name", "invocation_trigger", "skill.source"] },
  tool_result: { keys: ["tool_name", "error_type", "duration_ms"], when: (e) => e.success === "false" },
  tool_decision: { keys: ["tool_name", "source", "classifier_verdict", "classifier_category", "permission_mode"], when: (e) => e.decision === "reject" },
};

type Attr = { key: string; value: Record<string, unknown> };
type Body = {
  resourceLogs?: { resource?: { attributes?: Attr[] }; scopeLogs?: { logRecords?: { attributes?: Attr[] }[] }[] }[];
};

const value = (v: Record<string, unknown>) => v.stringValue ?? v.intValue ?? v.doubleValue ?? v.boolValue;

function signals(body: Body): Event[] {
  const out: Event[] = [];
  for (const rl of body.resourceLogs ?? []) {
    const version = rl.resource?.attributes?.find((a) => a.key === "service.version");
    for (const sl of rl.scopeLogs ?? []) {
      for (const record of sl.logRecords ?? []) {
        const all: Event = Object.fromEntries((record.attributes ?? []).map((a) => [a.key, value(a.value)]));
        const signal = SIGNALS[all["event.name"] as string];
        if (!signal || (signal.when && !signal.when(all))) continue;
        const event: Event = version ? { "service.version": value(version.value) } : {};
        for (const key of [...COMMON, ...signal.keys]) if (all[key] !== undefined) event[key] = all[key];
        out.push(event);
      }
    }
  }
  return out;
}

export function serve(port: number, dir: string) {
  mkdirSync(dir, { recursive: true });
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(req) {
      if (req.method === "POST" && new URL(req.url).pathname === "/v1/logs") {
        const lines = signals((await req.json()) as Body).map((e) => `${JSON.stringify(e)}\n`);
        const day = new Date().toLocaleDateString("sv");
        if (lines.length) appendFileSync(join(dir, `${day}.jsonl`), lines.join(""));
      }
      return Response.json({});
    },
  });
}

export const DIR = join(homedir(), ".local/state/claude-otel");

if (import.meta.main) serve(4318, DIR);
