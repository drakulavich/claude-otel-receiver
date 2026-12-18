import { expect, test } from "bun:test";
import { type Event, week } from "./week";

// Fields as receiver.ts wrote them for Claude Code 2.1.349 on 2026-12-17.
const at = (ts: string, session: string, more: Partial<Event>): Event => ({
  "event.name": "api_request",
  "event.timestamp": ts,
  "session.id": session,
  ...more,
});
const refused = (ts: string, more: Partial<Event>) => at(ts, "s1", { "event.name": "tool_decision", tool_name: "Bash", ...more });

const events = [
  at("2026-12-04T10:00:00Z", "old", { cost_usd: 7 }),
  refused("2026-12-04T10:01:00Z", { source: "config", classifier_verdict: "unavailable" }),
  at("2026-12-11T10:00:00Z", "s1", { cost_usd: 2 }),
  at("2026-12-11T12:00:00Z", "s1", { cost_usd: 3 }),
  at("2026-12-12T10:00:00Z", "s2", { cost_usd: 4 }),
  refused("2026-12-12T10:01:00Z", { source: "config", classifier_verdict: "unavailable" }),
  refused("2026-12-12T10:02:00Z", { source: "config", classifier_verdict: "unavailable" }),
  refused("2026-12-12T10:03:00Z", { source: "config", classifier_verdict: "block" }),
  refused("2026-12-12T10:04:00Z", { source: "hook", tool_name: "Read" }),
  refused("2026-12-12T10:05:00Z", { source: "hook", tool_name: "Read" }),
  refused("2026-12-12T10:06:00Z", { source: "user_reject" }),
];

test("a week counts its own events: cost, pauses, verdicts, hook denials by tool, costliest sessions", () => {
  expect(week(events, "2026-12-10", "2026-12-17")).toEqual({
    cost: 9,
    pauses: 1,
    pauseCost: 3,
    unavailable: 2,
    blocked: 1,
    hooks: { Read: 2 },
    top: [
      ["s1", 5],
      ["s2", 4],
    ],
  });
  expect(week(events, "2026-12-03", "2026-12-10")).toMatchObject({ cost: 7, unavailable: 1, blocked: 0, hooks: {} });
});

test("a pause across the start of the week belongs to the week of the later request", () => {
  const night = [at("2026-12-09T22:00:00Z", "s", { cost_usd: 1 }), at("2026-12-10T02:00:00Z", "s", { cost_usd: 5 })];
  expect(week(night, "2026-12-10", "2026-12-17")).toMatchObject({ cost: 5, pauses: 1, pauseCost: 5 });
  expect(week(night, "2026-12-03", "2026-12-10")).toMatchObject({ cost: 1, pauses: 0, pauseCost: 0 });
});
