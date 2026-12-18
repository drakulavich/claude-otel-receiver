#!/usr/bin/env bun
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DIR } from "./receiver";

// A line of receiver.ts's day files.
export type Event = {
  "event.name": string;
  "event.timestamp": string;
  "session.id": string;
  source?: string;
  tool_name?: string;
  classifier_verdict?: string;
  cost_usd?: number;
};

export function load(dir: string): Event[] {
  if (!existsSync(dir)) return [];
  const events = readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f))
    .flatMap((f) =>
      readFileSync(`${dir}/${f}`, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Event),
    );
  return events.sort((a, b) => a["event.timestamp"].localeCompare(b["event.timestamp"]));
}

// Requests that come more than an hour after the previous request of their session: the 1-hour cache is gone.
function pauses(events: Event[]): { requests: number; cost: number } {
  const prev = new Map<string, number>();
  const out = { requests: 0, cost: 0 };
  for (const e of events) {
    if (e["event.name"] !== "api_request") continue;
    const t = Date.parse(e["event.timestamp"]);
    const p = prev.get(e["session.id"]);
    if (p !== undefined && t - p > 60 * 60_000) {
      out.requests++;
      out.cost += e.cost_usd ?? 0;
    }
    prev.set(e["session.id"], t);
  }
  return out;
}

export function week(all: Event[], since: string, until: string) {
  const events = all.filter((e) => e["event.timestamp"] >= since && e["event.timestamp"] < until);
  const sessions = new Map<string, number>();
  const hooks: Record<string, number> = {};
  for (const e of events) {
    if (e.cost_usd) sessions.set(e["session.id"], (sessions.get(e["session.id"]) ?? 0) + e.cost_usd);
    if (e["event.name"] === "tool_decision" && e.source === "hook") hooks[e.tool_name ?? "?"] = (hooks[e.tool_name ?? "?"] ?? 0) + 1;
  }
  const [end, start] = [until, since].map((day) => pauses(all.filter((e) => e["event.timestamp"] < day)));
  const verdicts = (v: string) => events.filter((e) => e.classifier_verdict === v).length;
  return {
    cost: [...sessions.values()].reduce((a, b) => a + b, 0),
    pauses: end!.requests - start!.requests,
    pauseCost: end!.cost - start!.cost,
    unavailable: verdicts("unavailable"),
    blocked: verdicts("block"),
    hooks,
    top: [...sessions].sort((a, b) => b[1] - a[1]).slice(0, 3),
  };
}

if (import.meta.main) {
  const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
  const events = load(DIR);
  const [last, before] = [week(events, day(7), day(0)), week(events, day(14), day(7))];
  const hooks = (h: Record<string, number>) =>
    Object.entries(h)
      .map(([tool, n]) => `${tool} ${n}`)
      .join(", ") || "none";
  console.log(`${day(7)} to ${day(1)}, the week before in brackets`);
  console.log(`cost at API prices: $${last.cost.toFixed(0)} ($${before.cost.toFixed(0)})`);
  console.log(`refused with no auto mode verdict: ${last.unavailable} (${before.unavailable}); blocked by auto mode: ${last.blocked} (${before.blocked})`);
  console.log(`denied by hooks: ${hooks(last.hooks)} (${hooks(before.hooks)})`);
  console.log(`requests after a pause over 60 min: ${last.pauses}, $${last.pauseCost.toFixed(0)} (${before.pauses}, $${before.pauseCost.toFixed(0)})`);
  console.log(`costliest sessions: ${last.top.map(([s, c]) => `${s.slice(0, 8)} $${c.toFixed(0)}`).join(", ")}`);
}
