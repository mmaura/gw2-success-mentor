import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { farm, situation } from "../src/index.ts";
import { action, context, facts, NOW, objective, pack } from "./helpers.ts";

// Il est 18:58. Cycles de 2 h ancrés à 00:00 UTC.
const cycle = (closed: number, open: number) => ({ lead: [], pattern: [{ open: false, minutes: closed }, { open: true, minutes: open }, { open: false, minutes: 120 - closed - open }] });
const world = () => pack({
  locations: { L: { map: 1 } },
  events: {
    early: { availability: "RECURRING", location: "L", cycle: cycle(45, 30) }, // 18:45–19:15, en cours
    rich: { availability: "RECURRING", location: "L", cycle: cycle(50, 30) }, // 18:50–19:20, en cours
    soon: { availability: "RECURRING", location: "L", cycle: cycle(65, 10) }, // 19:05
    late: { availability: "RECURRING", location: "L", cycle: cycle(5, 10) }, // 20:05, hors horizon
  },
  objectives: { goal: objective(1), extra: objective(1) },
  actions: {
    early: action([], { event: "early" }), rich: action(["extra"], { event: "rich" }), soon: action([], { event: "soon" }), late: action([], { event: "late" }),
    act: action(["goal"]),
  },
});

describe("mode Farm (D88)", () => {
  test("en cours d'abord, celle qui remplit le plus en passant ; puis à venir dans l'horizon", () => {
    const p = world();
    const states = situation(p, facts(), context({ active: ["goal", "extra"] })).actions;
    const slots = farm(p, ["early", "rich", "soon", "late"], states, NOW, 60 * 60_000);
    assert.deepEqual(slots.map((s) => [s.action, s.open, s.passing]), [["rich", true, ["extra"]], ["early", true, []], ["soon", false, []]]);
  });
});
